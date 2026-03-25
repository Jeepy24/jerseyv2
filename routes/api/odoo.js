const express = require("express");
const router = express.Router();
const db = require("../../db");
const { getSetting } = require("../../helpers/settings");

// Fetch draft quotes from Odoo via n8n
router.post("/fetch-quotes", async (req, res) => {
  try {
    const webhookUrl = await getSetting("n8n_webhook_odoo");
    if (!webhookUrl) {
      return res.status(400).json({ error: "Webhook Odoo non configuré. Allez dans Admin > Settings." });
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_draft_quotes" }),
    });

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("Odoo fetch error:", err);
    res.status(500).json({ error: "Erreur récupération devis: " + err.message });
  }
});

// Import selected quotes as commandes
router.post("/import", async (req, res) => {
  try {
    const { quotes } = req.body;
    if (!quotes || !Array.isArray(quotes) || quotes.length === 0) {
      return res.status(400).json({ error: "Aucun devis sélectionné" });
    }

    let imported = 0;
    for (const quote of quotes) {
      // Skip if already imported
      const [existing] = await db.query("SELECT id FROM commandes WHERE odoo_order_id = ?", [quote.display_name]);
      if (existing.length > 0) continue;

      // Auto-generate reference
      const year = new Date().getFullYear();
      const [lastCmd] = await db.query(
        "SELECT reference FROM commandes WHERE reference LIKE ? ORDER BY id DESC LIMIT 1",
        [`CMD-${year}-%`]
      );
      let nextNum = 1;
      if (lastCmd.length > 0) {
        const match = lastCmd[0].reference.match(/CMD-\d{4}-(\d+)/);
        if (match) nextNum = parseInt(match[1]) + 1;
      }
      const reference = `CMD-${year}-${String(nextNum).padStart(4, "0")}`;

      // Build body_facture
      const bodyFacture = JSON.stringify(quote.order_lines || []);

      // Suggest dossier
      const dossier =
        quote.dossier ||
        (quote.order_lines && quote.order_lines.length > 0
          ? quote.order_lines[0].name + " - " + (quote.client_name || quote.partner_id)
          : quote.client_name || quote.partner_id);

      await db.query(
        "INSERT INTO commandes (reference, client, dossier, odoo_order_id, body_facture, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [reference, quote.client_name || quote.partner_id || "", dossier, quote.display_name, bodyFacture, "", req.session.user.id]
      );
      imported++;
    }

    res.json({ success: true, imported });
  } catch (err) {
    console.error("Odoo import error:", err);
    res.status(500).json({ error: "Erreur import: " + err.message });
  }
});

module.exports = router;
