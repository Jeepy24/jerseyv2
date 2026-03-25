const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

// List all commandes
router.get("/", requireAuth, async (req, res) => {
  try {
    const [commandes] = await db.query(
      "SELECT * FROM commandes ORDER BY created_at DESC"
    );
    res.render("commandes/index", { title: "Commandes", commandes });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// New commande form
router.get("/new", requireAuth, (req, res) => {
  res.render("commandes/form", { title: "Nouvelle commande", commande: null });
});

// Create commande
router.post("/", requireAuth, async (req, res) => {
  const { client, dossier, notes } = req.body;
  try {
    const year = new Date().getFullYear();
    const [rows] = await db.query(
      "SELECT COUNT(*) AS cnt FROM commandes WHERE reference LIKE ?",
      [`CMD-${year}-%`]
    );
    const num = (parseInt(rows[0].cnt) + 1).toString().padStart(4, "0");
    const reference = `CMD-${year}-${num}`;

    await db.query(
      "INSERT INTO commandes (reference, client, dossier, notes, created_by) VALUES (?, ?, ?, ?, ?)",
      [reference, client, dossier || null, notes || null, req.session.user.id]
    );
    res.redirect("/commandes");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Show commande detail
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const [commandes] = await db.query(
      "SELECT * FROM commandes WHERE id = ?",
      [req.params.id]
    );
    if (commandes.length === 0) return res.status(404).send("Commande introuvable");

    const [feuilles] = await db.query(
      "SELECT * FROM feuilles_route WHERE commande_id = ? ORDER BY created_at DESC",
      [req.params.id]
    );

    res.render("commandes/show", {
      title: `Commande ${commandes[0].reference}`,
      commande: commandes[0],
      feuilles,
    });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Edit commande form
router.get("/:id/edit", requireAuth, async (req, res) => {
  try {
    const [commandes] = await db.query(
      "SELECT * FROM commandes WHERE id = ?",
      [req.params.id]
    );
    if (commandes.length === 0) return res.status(404).send("Commande introuvable");

    res.render("commandes/form", {
      title: `Modifier ${commandes[0].reference}`,
      commande: commandes[0],
    });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Update commande
router.post("/:id", requireAuth, async (req, res) => {
  const { client, dossier, notes } = req.body;
  try {
    await db.query(
      "UPDATE commandes SET client = ?, dossier = ?, notes = ? WHERE id = ?",
      [client, dossier || null, notes || null, req.params.id]
    );
    res.redirect("/commandes");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Batch create feuilles de route
router.post("/:id/feuilles-batch", requireAuth, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const jobs = req.body.jobs || [];
    for (const job of Object.values(jobs)) {
      if (!job.nom_job || !job.nom_job.trim()) continue;

      const [result] = await conn.query(
        `INSERT INTO feuilles_route (commande_id, nom_job, date_evenement, date_expedition, categorie, quantite, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          req.params.id,
          job.nom_job.trim(),
          job.date_evenement || null,
          job.date_expedition || null,
          job.categorie || null,
          job.quantite || 0,
          req.session.user.id,
        ]
      );

      await conn.query(
        "INSERT INTO feuille_history (feuille_id, field_changed, old_value, new_value, changed_by) VALUES (?, ?, ?, ?, ?)",
        [result.insertId, "creation", null, "Feuille cr\u00e9\u00e9e (batch)", req.session.user.id]
      );
    }

    await conn.commit();
    res.redirect("/commandes/" + req.params.id);
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Erreur serveur : " + err.message);
  } finally {
    conn.release();
  }
});

// Delete commande
router.post("/:id/delete", requireAuth, async (req, res) => {
  try {
    await db.query("DELETE FROM commandes WHERE id = ?", [req.params.id]);
    res.redirect("/commandes");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

module.exports = router;
