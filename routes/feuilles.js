const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

// Helper: compute statut from steps
function computeStatut(steps) {
  const { step_infographie, step_coupe, step_facon, step_expedition } = steps;
  if (step_expedition) return "Expedie";
  if (step_infographie && step_coupe && step_facon && step_expedition) return "Termine";
  if (step_infographie || step_coupe || step_facon || step_expedition) return "En cours";
  return "En attente";
}

// Helper: sync junction table (MySQL batch insert)
async function syncJunction(conn, table, feuilleId, column, ids) {
  await conn.query(`DELETE FROM ${table} WHERE feuille_id = ?`, [feuilleId]);
  if (ids && ids.length > 0) {
    const values = ids.map(id => [feuilleId, parseInt(id)]);
    await conn.query(`INSERT INTO ${table} (feuille_id, ${column}) VALUES ?`, [values]);
  }
}

// Helper: log history
async function logHistory(conn, feuilleId, field, oldVal, newVal, userId) {
  if (String(oldVal || "") !== String(newVal || "")) {
    await conn.query(
      "INSERT INTO feuille_history (feuille_id, field_changed, old_value, new_value, changed_by) VALUES (?, ?, ?, ?, ?)",
      [feuilleId, field, oldVal || null, newVal || null, userId]
    );
  }
}

// GET / - list all feuilles
router.get("/", async (req, res) => {
  try {
    const [feuilles] = await db.query(`
      SELECT f.*, c.client AS client_name,
        (IFNULL(f.step_infographie,0) + IFNULL(f.step_coupe,0) + IFNULL(f.step_facon,0) + IFNULL(f.step_expedition,0)) AS steps_done
      FROM feuilles_route f
      LEFT JOIN commandes c ON f.commande_id = c.id
      ORDER BY f.created_at DESC
    `);
    res.render("feuilles/index", { title: "Feuilles de route", feuilles });
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

// GET /new - show create form
router.get("/new", async (req, res) => {
  try {
    const [commandes] = await db.query("SELECT id, reference, client FROM commandes ORDER BY client");
    const [articles] = await db.query("SELECT id, modele FROM articles ORDER BY modele");
    const [tissus] = await db.query("SELECT id, nom FROM tissus ORDER BY nom");
    const [designs] = await db.query("SELECT id, nom FROM designs ORDER BY nom");
    const [patronage] = await db.query("SELECT id, ref_patronage FROM patronage ORDER BY ref_patronage");
    const [users] = await db.query("SELECT id, name FROM users ORDER BY name");

    res.render("feuilles/form", {
      title: "Nouvelle feuille de route",
      feuille: null,
      commandes,
      articles,
      tissus,
      designs,
      patronage,
      users,
      selectedArticles: [],
      selectedTissus: [],
      selectedDesigns: [],
      selectedPatronage: [],
      preselectedCommande: req.query.commande_id || null,
    });
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

// POST / - create feuille
router.post("/", async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const {
      commande_id, nom_job, date_evenement, date_expedition,
      couleurs, categorie, commentaires, lien_pdf, ventilation_tailles,
    } = req.body;

    // Parse ventilation and auto-calculate quantity
    let ventilationJson = null;
    let quantite = parseInt(req.body.quantite) || 0;
    if (ventilation_tailles) {
      try {
        const parsed = JSON.parse(ventilation_tailles);
        if (Array.isArray(parsed) && parsed.length > 0) {
          ventilationJson = ventilation_tailles;
          quantite = parsed.reduce((sum, v) => sum + (parseInt(v.quantite) || 0), 0);
        }
      } catch (e) {}
    }

    const articleIds = req.body.articles ? [].concat(req.body.articles) : [];
    const tissuIds = req.body.tissus ? [].concat(req.body.tissus) : [];
    const designIds = req.body.designs ? [].concat(req.body.designs) : [];
    const patronageIds = req.body.patronage ? [].concat(req.body.patronage) : [];

    const [result] = await conn.query(
      `INSERT INTO feuilles_route
        (commande_id, nom_job, date_evenement, date_expedition, couleurs, quantite, categorie, commentaires, lien_pdf, ventilation_tailles, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        commande_id, nom_job,
        date_evenement || null, date_expedition || null,
        couleurs, quantite, categorie, commentaires, lien_pdf, ventilationJson,
        req.session.user.id,
      ]
    );

    const feuilleId = result.insertId;

    await syncJunction(conn, "feuille_articles", feuilleId, "article_id", articleIds);
    await syncJunction(conn, "feuille_tissus", feuilleId, "tissu_id", tissuIds);
    await syncJunction(conn, "feuille_designs", feuilleId, "design_id", designIds);
    await syncJunction(conn, "feuille_patronage", feuilleId, "patronage_id", patronageIds);

    await conn.query(
      "INSERT INTO feuille_history (feuille_id, field_changed, old_value, new_value, changed_by) VALUES (?, ?, ?, ?, ?)",
      [feuilleId, "creation", null, "Feuille de route creee", req.session.user.id]
    );

    await conn.commit();
    res.redirect("/feuilles/" + feuilleId);
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Erreur serveur: " + err.message);
  } finally {
    conn.release();
  }
});

// GET /:id - show detail
router.get("/:id", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT f.*, c.client AS client_name, c.reference AS commande_ref
      FROM feuilles_route f
      LEFT JOIN commandes c ON f.commande_id = c.id
      WHERE f.id = ?
    `, [req.params.id]);

    if (rows.length === 0) return res.status(404).send("Feuille introuvable");
    const feuille = rows[0];

    // Users for responsable names
    const [users] = await db.query("SELECT id, name FROM users");
    const usersMap = {};
    users.forEach((u) => { usersMap[u.id] = u.name; });

    // Relations
    const [articles] = await db.query(`
      SELECT a.* FROM articles a
      JOIN feuille_articles fa ON fa.article_id = a.id
      WHERE fa.feuille_id = ?
    `, [req.params.id]);

    const [tissus] = await db.query(`
      SELECT t.* FROM tissus t
      JOIN feuille_tissus ft ON ft.tissu_id = t.id
      WHERE ft.feuille_id = ?
    `, [req.params.id]);

    const [designs] = await db.query(`
      SELECT d.* FROM designs d
      JOIN feuille_designs fd ON fd.design_id = d.id
      WHERE fd.feuille_id = ?
    `, [req.params.id]);

    const [patronageList] = await db.query(`
      SELECT p.* FROM patronage p
      JOIN feuille_patronage fp ON fp.patronage_id = p.id
      WHERE fp.feuille_id = ?
    `, [req.params.id]);

    // History
    const [history] = await db.query(`
      SELECT fh.*, u.name AS user_name
      FROM feuille_history fh
      LEFT JOIN users u ON fh.changed_by = u.id
      WHERE fh.feuille_id = ?
      ORDER BY fh.changed_at DESC
    `, [req.params.id]);

    res.render("feuilles/show", {
      title: feuille.nom_job,
      feuille,
      articles,
      tissus,
      designs,
      patronage: patronageList,
      history,
      users,
      usersMap,
    });
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

// GET /:id/edit - show edit form
router.get("/:id/edit", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM feuilles_route WHERE id = ?", [req.params.id]);
    if (rows.length === 0) return res.status(404).send("Feuille introuvable");
    const feuille = rows[0];

    const [commandes] = await db.query("SELECT id, reference, client FROM commandes ORDER BY client");
    const [articles] = await db.query("SELECT id, modele FROM articles ORDER BY modele");
    const [tissus] = await db.query("SELECT id, nom FROM tissus ORDER BY nom");
    const [designs] = await db.query("SELECT id, nom FROM designs ORDER BY nom");
    const [patronage] = await db.query("SELECT id, ref_patronage FROM patronage ORDER BY ref_patronage");
    const [users] = await db.query("SELECT id, name FROM users ORDER BY name");

    const [selArticles] = await db.query("SELECT article_id FROM feuille_articles WHERE feuille_id = ?", [req.params.id]);
    const [selTissus] = await db.query("SELECT tissu_id FROM feuille_tissus WHERE feuille_id = ?", [req.params.id]);
    const [selDesigns] = await db.query("SELECT design_id FROM feuille_designs WHERE feuille_id = ?", [req.params.id]);
    const [selPatronage] = await db.query("SELECT patronage_id FROM feuille_patronage WHERE feuille_id = ?", [req.params.id]);

    res.render("feuilles/form", {
      title: "Modifier " + feuille.nom_job,
      feuille,
      commandes,
      articles,
      tissus,
      designs,
      patronage,
      users,
      selectedArticles: selArticles.map((r) => r.article_id),
      selectedTissus: selTissus.map((r) => r.tissu_id),
      selectedDesigns: selDesigns.map((r) => r.design_id),
      selectedPatronage: selPatronage.map((r) => r.patronage_id),
      preselectedCommande: null,
    });
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

// POST /:id - update feuille
router.post("/:id", async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query("SELECT * FROM feuilles_route WHERE id = ?", [req.params.id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).send("Feuille introuvable");
    }
    const old = existing[0];

    const {
      commande_id, nom_job, date_evenement, date_expedition,
      couleurs, categorie, commentaires, lien_pdf, ventilation_tailles,
    } = req.body;

    let ventilationJson = null;
    let quantite = parseInt(req.body.quantite) || 0;
    if (ventilation_tailles) {
      try {
        const parsed = JSON.parse(ventilation_tailles);
        if (Array.isArray(parsed) && parsed.length > 0) {
          ventilationJson = ventilation_tailles;
          quantite = parsed.reduce((sum, v) => sum + (parseInt(v.quantite) || 0), 0);
        }
      } catch (e) {}
    }

    const articleIds = req.body.articles ? [].concat(req.body.articles) : [];
    const tissuIds = req.body.tissus ? [].concat(req.body.tissus) : [];
    const designIds = req.body.designs ? [].concat(req.body.designs) : [];
    const patronageIds = req.body.patronage ? [].concat(req.body.patronage) : [];

    await conn.query(
      `UPDATE feuilles_route SET
        commande_id=?, nom_job=?, date_evenement=?, date_expedition=?,
        couleurs=?, quantite=?, categorie=?, commentaires=?, lien_pdf=?, ventilation_tailles=?
       WHERE id=?`,
      [
        commande_id, nom_job,
        date_evenement || null, date_expedition || null,
        couleurs, quantite, categorie, commentaires, lien_pdf, ventilationJson,
        req.params.id,
      ]
    );

    // Log field changes
    const fields = ["commande_id", "nom_job", "date_evenement", "date_expedition", "couleurs", "quantite", "categorie", "commentaires", "lien_pdf"];
    const newVals = { commande_id, nom_job, date_evenement, date_expedition, couleurs, quantite, categorie, commentaires, lien_pdf };
    for (const f of fields) {
      await logHistory(conn, req.params.id, f, old[f], newVals[f], req.session.user.id);
    }

    // Re-sync junction tables
    await syncJunction(conn, "feuille_articles", req.params.id, "article_id", articleIds);
    await syncJunction(conn, "feuille_tissus", req.params.id, "tissu_id", tissuIds);
    await syncJunction(conn, "feuille_designs", req.params.id, "design_id", designIds);
    await syncJunction(conn, "feuille_patronage", req.params.id, "patronage_id", patronageIds);

    await conn.commit();
    res.redirect("/feuilles/" + req.params.id);
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Erreur serveur: " + err.message);
  } finally {
    conn.release();
  }
});

// POST /:id/delete - delete feuille
router.post("/:id/delete", async (req, res) => {
  try {
    await db.query("DELETE FROM feuilles_route WHERE id = ?", [req.params.id]);
    res.redirect("/feuilles");
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

// POST /:id/step - toggle pipeline step
router.post("/:id/step", async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const { step, value, responsable } = req.body;
    const validSteps = ["infographie", "coupe", "facon", "expedition"];
    if (!validSteps.includes(step)) {
      await conn.rollback();
      return res.status(400).send("Etape invalide");
    }

    const [existing] = await conn.query("SELECT * FROM feuilles_route WHERE id = ?", [req.params.id]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).send("Feuille introuvable");
    }
    const old = existing[0];

    const stepCol = `step_${step}`;
    const respCol = `resp_${step}`;
    const newValue = parseInt(value) ? 1 : 0;
    const respValue = newValue ? (responsable || req.session.user.id) : null;

    await conn.query(
      `UPDATE feuilles_route SET \`${stepCol}\` = ?, \`${respCol}\` = ? WHERE id = ?`,
      [newValue, respValue, req.params.id]
    );

    // Recompute statut
    const steps = {
      step_infographie: step === "infographie" ? newValue : old.step_infographie,
      step_coupe: step === "coupe" ? newValue : old.step_coupe,
      step_facon: step === "facon" ? newValue : old.step_facon,
      step_expedition: step === "expedition" ? newValue : old.step_expedition,
    };
    const newStatut = computeStatut(steps);

    await conn.query("UPDATE feuilles_route SET statut = ? WHERE id = ?", [newStatut, req.params.id]);

    // Log
    await logHistory(conn, req.params.id, stepCol, old[stepCol], newValue, req.session.user.id);
    if (old.statut !== newStatut) {
      await logHistory(conn, req.params.id, "statut", old.statut, newStatut, req.session.user.id);
    }

    await conn.commit();
    res.redirect("/feuilles/" + req.params.id);
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Erreur serveur: " + err.message);
  } finally {
    conn.release();
  }
});

module.exports = router;
