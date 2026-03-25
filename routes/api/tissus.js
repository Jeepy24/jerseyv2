const express = require("express");
const router = express.Router();
const db = require("../../db");
const { requireAuth } = require("../../middleware/auth");

// Create tissu and return JSON
router.post("/", requireAuth, async (req, res) => {
  const { nom, description, stock } = req.body;
  try {
    const [result] = await db.query(
      "INSERT INTO tissus (nom, description, stock) VALUES (?, ?, ?)",
      [nom, description || null, stock || 0]
    );
    res.json({ id: result.insertId, label: nom });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
