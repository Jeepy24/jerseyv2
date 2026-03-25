const express = require("express");
const router = express.Router();
const db = require("../../db");
const { requireAuth } = require("../../middleware/auth");

// Create article and return JSON
router.post("/", requireAuth, async (req, res) => {
  const { modele, type, notes, code_sage } = req.body;
  try {
    const [result] = await db.query(
      "INSERT INTO articles (modele, type, notes, code_sage) VALUES (?, ?, ?, ?)",
      [modele, type || null, notes || null, code_sage || null]
    );
    res.json({ id: result.insertId, label: modele });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
