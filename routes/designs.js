const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

// List all designs
router.get("/", requireAuth, async (req, res) => {
  try {
    const [designs] = await db.query(
      "SELECT * FROM designs ORDER BY created_at DESC"
    );
    res.render("designs/index", { title: "Designs", designs });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// New design form
router.get("/new", requireAuth, (req, res) => {
  res.render("designs/form", { title: "Nouveau design", design: null });
});

// Create design
router.post("/", requireAuth, async (req, res) => {
  const { nom, type, fichier_source, visuel, notes } = req.body;
  try {
    await db.query(
      "INSERT INTO designs (nom, type, fichier_source, visuel, notes) VALUES (?, ?, ?, ?, ?)",
      [nom, type || "Autre", fichier_source || null, visuel || null, notes || null]
    );
    res.redirect("/designs");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Edit design form
router.get("/:id/edit", requireAuth, async (req, res) => {
  try {
    const [designs] = await db.query(
      "SELECT * FROM designs WHERE id = ?",
      [req.params.id]
    );
    if (designs.length === 0) return res.status(404).send("Design introuvable");

    res.render("designs/form", {
      title: `Modifier ${designs[0].nom}`,
      design: designs[0],
    });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Update design
router.post("/:id", requireAuth, async (req, res) => {
  const { nom, type, fichier_source, visuel, notes } = req.body;
  try {
    await db.query(
      "UPDATE designs SET nom = ?, type = ?, fichier_source = ?, visuel = ?, notes = ? WHERE id = ?",
      [nom, type || "Autre", fichier_source || null, visuel || null, notes || null, req.params.id]
    );
    res.redirect("/designs");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Delete design
router.post("/:id/delete", requireAuth, async (req, res) => {
  try {
    await db.query("DELETE FROM designs WHERE id = ?", [req.params.id]);
    res.redirect("/designs");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

module.exports = router;
