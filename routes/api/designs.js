const express = require("express");
const router = express.Router();
const db = require("../../db");
const { requireAuth } = require("../../middleware/auth");

// Create design and return JSON
router.post("/", requireAuth, async (req, res) => {
  const { nom, type, fichier_source, visuel, notes } = req.body;
  try {
    const [result] = await db.query(
      "INSERT INTO designs (nom, type, fichier_source, visuel, notes) VALUES (?, ?, ?, ?, ?)",
      [nom, type || "Autre", fichier_source || null, visuel || null, notes || null]
    );
    res.json({ id: result.insertId, label: nom });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
