const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const storage = multer.diskStorage({
  destination: path.join(__dirname, "../public/uploads/patronage"),
  filename: (req, file, cb) => {
    cb(null, "patronage-" + Date.now() + "-" + file.fieldname + ".png");
  },
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    cb(null, path.extname(file.originalname).toLowerCase() === ".png");
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

// List all patronage
router.get("/", requireAuth, async (req, res) => {
  try {
    const [patronages] = await db.query(
      "SELECT * FROM patronage ORDER BY created_at DESC"
    );
    res.render("patronage/index", { title: "Patronage", patronages });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// New patronage form
router.get("/new", requireAuth, (req, res) => {
  res.render("patronage/form", { title: "Nouveau patronage", patronage: null });
});

// Create patronage
router.post("/", requireAuth, upload.fields([{ name: "visuel_1", maxCount: 1 }, { name: "visuel_2", maxCount: 1 }]), async (req, res) => {
  const { ref_patronage, ref_lectra, ancien_nom, fichier_illustrator, dossier, notes_placement, temps_minutes, temps_secondes, consommation_tissu } = req.body;
  const visuel1 = req.files && req.files.visuel_1 ? "/uploads/patronage/" + req.files.visuel_1[0].filename : null;
  const visuel2 = req.files && req.files.visuel_2 ? "/uploads/patronage/" + req.files.visuel_2[0].filename : null;
  try {
    await db.query(
      `INSERT INTO patronage (ref_patronage, ref_lectra, ancien_nom, fichier_illustrator, dossier, notes_placement, temps_minutes, temps_secondes, consommation_tissu, visuel_1, visuel_2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ref_patronage, ref_lectra || null, ancien_nom || null, fichier_illustrator || null, dossier || null, notes_placement || null, temps_minutes || 0, temps_secondes || 0, consommation_tissu || 0, visuel1, visuel2]
    );
    res.redirect("/patronage");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Edit patronage form
router.get("/:id/edit", requireAuth, async (req, res) => {
  try {
    const [patronages] = await db.query(
      "SELECT * FROM patronage WHERE id = ?",
      [req.params.id]
    );
    if (patronages.length === 0) return res.status(404).send("Patronage introuvable");

    res.render("patronage/form", {
      title: `Modifier ${patronages[0].ref_patronage}`,
      patronage: patronages[0],
    });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Update patronage
router.post("/:id", requireAuth, upload.fields([{ name: "visuel_1", maxCount: 1 }, { name: "visuel_2", maxCount: 1 }]), async (req, res) => {
  const { ref_patronage, ref_lectra, ancien_nom, fichier_illustrator, dossier, notes_placement, temps_minutes, temps_secondes, consommation_tissu } = req.body;
  try {
    // Get old record for cleanup
    const [old] = await db.query("SELECT visuel_1, visuel_2 FROM patronage WHERE id = ?", [req.params.id]);
    let visuel1 = old.length > 0 ? old[0].visuel_1 : null;
    let visuel2 = old.length > 0 ? old[0].visuel_2 : null;

    if (req.files && req.files.visuel_1) {
      if (visuel1) try { fs.unlinkSync(path.join(__dirname, "../public", visuel1)); } catch (e) {}
      visuel1 = "/uploads/patronage/" + req.files.visuel_1[0].filename;
    }
    if (req.files && req.files.visuel_2) {
      if (visuel2) try { fs.unlinkSync(path.join(__dirname, "../public", visuel2)); } catch (e) {}
      visuel2 = "/uploads/patronage/" + req.files.visuel_2[0].filename;
    }

    await db.query(
      `UPDATE patronage SET ref_patronage = ?, ref_lectra = ?, ancien_nom = ?, fichier_illustrator = ?, dossier = ?, notes_placement = ?, temps_minutes = ?, temps_secondes = ?, consommation_tissu = ?, visuel_1 = ?, visuel_2 = ? WHERE id = ?`,
      [ref_patronage, ref_lectra || null, ancien_nom || null, fichier_illustrator || null, dossier || null, notes_placement || null, temps_minutes || 0, temps_secondes || 0, consommation_tissu || 0, visuel1, visuel2, req.params.id]
    );
    res.redirect("/patronage");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Delete patronage
router.post("/:id/delete", requireAuth, async (req, res) => {
  try {
    await db.query("DELETE FROM patronage WHERE id = ?", [req.params.id]);
    res.redirect("/patronage");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

module.exports = router;
