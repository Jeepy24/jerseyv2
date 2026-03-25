const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

// List all tissus
router.get("/", requireAuth, async (req, res) => {
  try {
    const [tissus] = await db.query(
      "SELECT * FROM tissus ORDER BY created_at DESC"
    );
    res.render("tissus/index", { title: "Tissus", tissus });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// New tissu form
router.get("/new", requireAuth, (req, res) => {
  res.render("tissus/form", { title: "Nouveau tissu", tissu: null });
});

// Create tissu
router.post("/", requireAuth, async (req, res) => {
  const { nom, description, stock } = req.body;
  try {
    await db.query(
      "INSERT INTO tissus (nom, description, stock) VALUES (?, ?, ?)",
      [nom, description || null, stock || 0]
    );
    res.redirect("/tissus");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Edit tissu form
router.get("/:id/edit", requireAuth, async (req, res) => {
  try {
    const [tissus] = await db.query(
      "SELECT * FROM tissus WHERE id = ?",
      [req.params.id]
    );
    if (tissus.length === 0) return res.status(404).send("Tissu introuvable");

    res.render("tissus/form", {
      title: `Modifier ${tissus[0].nom}`,
      tissu: tissus[0],
    });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Update tissu
router.post("/:id", requireAuth, async (req, res) => {
  const { nom, description, stock } = req.body;
  try {
    await db.query(
      "UPDATE tissus SET nom = ?, description = ?, stock = ? WHERE id = ?",
      [nom, description || null, stock || 0, req.params.id]
    );
    res.redirect("/tissus");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Delete tissu
router.post("/:id/delete", requireAuth, async (req, res) => {
  try {
    await db.query("DELETE FROM tissus WHERE id = ?", [req.params.id]);
    res.redirect("/tissus");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

module.exports = router;
