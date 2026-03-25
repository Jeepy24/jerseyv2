const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

// Multer config for article images
const storage = multer.diskStorage({
  destination: path.join(__dirname, "../public/uploads/articles"),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `article-${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = [".png", ".jpg", ".jpeg", ".gif", ".webp"];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// List all articles
router.get("/", requireAuth, async (req, res) => {
  try {
    const [articles] = await db.query("SELECT * FROM articles ORDER BY created_at DESC");
    res.render("articles/index", { title: "Articles", articles });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// New article form
router.get("/new", requireAuth, (req, res) => {
  res.render("articles/form", { title: "Nouvel article", article: null });
});

// Create article
router.post("/", requireAuth, upload.single("visuel"), async (req, res) => {
  const { modele, type, notes, code_sage } = req.body;
  const visuel = req.file ? `/uploads/articles/${req.file.filename}` : null;
  try {
    await db.query(
      "INSERT INTO articles (modele, type, notes, code_sage, visuel) VALUES (?, ?, ?, ?, ?)",
      [modele, type || null, notes || null, code_sage || null, visuel]
    );
    res.redirect("/articles");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Edit article form
router.get("/:id/edit", requireAuth, async (req, res) => {
  try {
    const [articles] = await db.query("SELECT * FROM articles WHERE id = ?", [req.params.id]);
    if (articles.length === 0) return res.status(404).send("Article introuvable");
    res.render("articles/form", { title: `Modifier ${articles[0].modele}`, article: articles[0] });
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Update article
router.post("/:id", requireAuth, upload.single("visuel"), async (req, res) => {
  const { modele, type, notes, code_sage } = req.body;
  try {
    if (req.file) {
      // Delete old image
      const [old] = await db.query("SELECT visuel FROM articles WHERE id = ?", [req.params.id]);
      if (old[0] && old[0].visuel) {
        const oldPath = path.join(__dirname, "../public", old[0].visuel);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      const visuel = `/uploads/articles/${req.file.filename}`;
      await db.query(
        "UPDATE articles SET modele = ?, type = ?, notes = ?, code_sage = ?, visuel = ? WHERE id = ?",
        [modele, type || null, notes || null, code_sage || null, visuel, req.params.id]
      );
    } else {
      await db.query(
        "UPDATE articles SET modele = ?, type = ?, notes = ?, code_sage = ? WHERE id = ?",
        [modele, type || null, notes || null, code_sage || null, req.params.id]
      );
    }
    res.redirect("/articles");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

// Delete article
router.post("/:id/delete", requireAuth, async (req, res) => {
  try {
    const [old] = await db.query("SELECT visuel FROM articles WHERE id = ?", [req.params.id]);
    if (old[0] && old[0].visuel) {
      const oldPath = path.join(__dirname, "../public", old[0].visuel);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
    await db.query("DELETE FROM articles WHERE id = ?", [req.params.id]);
    res.redirect("/articles");
  } catch (err) {
    res.status(500).send("Erreur serveur : " + err.message);
  }
});

module.exports = router;
