const express = require("express");
const router = express.Router();
const { getSettings, setSetting } = require("../helpers/settings");

router.get("/settings", async (req, res) => {
  try {
    const settings = await getSettings();
    res.render("admin/settings", { title: "Administration", settings });
  } catch (err) {
    res.status(500).send("Erreur: " + err.message);
  }
});

router.post("/settings", async (req, res) => {
  try {
    const keys = [
      "n8n_webhook_odoo",
      "n8n_webhook_pdf",
      "odoo_api_key",
      "odoo_db",
      "odoo_user",
      "stock_alert_threshold",
    ];
    for (const key of keys) {
      if (req.body[key] !== undefined) {
        await setSetting(key, req.body[key]);
      }
    }
    const settings = await getSettings();
    res.render("admin/settings", {
      title: "Administration",
      settings,
      success: "Paramètres enregistrés",
    });
  } catch (err) {
    res.status(500).send("Erreur: " + err.message);
  }
});

module.exports = router;
