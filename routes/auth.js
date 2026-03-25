const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const db = require("../db");

router.get("/login", (req, res) => {
  if (req.session.user) return res.redirect("/dashboard");
  res.render("login", { error: null, layout: false });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    if (rows.length === 0) {
      return res.render("login", { error: "Email ou mot de passe incorrect", layout: false });
    }
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.render("login", { error: "Email ou mot de passe incorrect", layout: false });
    }
    req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    res.redirect("/dashboard");
  } catch (err) {
    console.error("Login error:", err.message);
    res.render("login", { error: "Erreur serveur", layout: false });
  }
});

router.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/login");
});

module.exports = router;
