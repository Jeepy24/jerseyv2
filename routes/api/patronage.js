const express = require("express");
const router = express.Router();
const db = require("../../db");

router.post("/", async (req, res) => {
  const { ref_patronage, ref_lectra } = req.body;
  if (!ref_patronage) return res.status(400).json({ error: "R\u00e9f. patronage requise" });

  try {
    const [result] = await db.query(
      "INSERT INTO patronage (ref_patronage, ref_lectra) VALUES (?, ?)",
      [ref_patronage, ref_lectra || null]
    );
    res.json({ id: result.insertId, label: ref_patronage });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
