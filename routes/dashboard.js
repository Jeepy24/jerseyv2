const express = require("express");
const router = express.Router();
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getSetting } = require("../helpers/settings");

router.get("/", requireAuth, async (req, res) => {
  try {
    const [feuilles] = await db.query(`
      SELECT f.*, c.client AS client_name,
        (IFNULL(f.step_infographie,0) + IFNULL(f.step_coupe,0) + IFNULL(f.step_facon,0) + IFNULL(f.step_expedition,0)) AS steps_done
      FROM feuilles_route f
      LEFT JOIN commandes c ON f.commande_id = c.id
      ORDER BY f.date_expedition ASC, f.created_at DESC
    `);

    const columns = [
      { key: "commandes", label: "Commandes", color: "#94a3b8", cards: feuilles.filter((f) => !f.step_infographie) },
      { key: "infographie", label: "Infographie & BAT", color: "#a78bfa", cards: feuilles.filter((f) => f.step_infographie && !f.step_coupe) },
      { key: "coupe", label: "Coupe", color: "#f97316", cards: feuilles.filter((f) => f.step_coupe && !f.step_facon) },
      { key: "facon", label: "Façon", color: "#f59e0b", cards: feuilles.filter((f) => f.step_facon && !f.step_expedition) },
      { key: "expedition", label: "Expédition", color: "#34d399", cards: feuilles.filter((f) => f.step_expedition) },
    ];

    // Stock alerts
    let lowStockTissus = [];
    try {
      const threshold = parseInt(await getSetting("stock_alert_threshold")) || 5;
      const [tissus] = await db.query("SELECT id, nom, stock FROM tissus WHERE stock < ? ORDER BY stock ASC", [threshold]);
      lowStockTissus = tissus;
    } catch (e) {}

    res.render("dashboard", { title: "Dashboard", columns, lowStockTissus });
  } catch (err) {
    res.status(500).send("Erreur serveur: " + err.message);
  }
});

module.exports = router;
