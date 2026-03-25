const express = require("express");
const router = express.Router();
const db = require("../../db");
const { getSetting } = require("../../helpers/settings");

// Generate PDF via n8n webhook
router.post("/:id/generate-pdf", async (req, res) => {
  try {
    const webhookUrl = await getSetting("n8n_webhook_pdf");
    if (!webhookUrl) {
      return res.status(400).json({ error: "Webhook PDF non configuré. Allez dans Admin > Settings." });
    }

    // Load feuille with commande
    const [feuilles] = await db.query(
      `SELECT f.*, c.reference AS commande_ref, c.client AS client_name, c.dossier
       FROM feuilles_route f
       LEFT JOIN commandes c ON f.commande_id = c.id
       WHERE f.id = ?`,
      [req.params.id]
    );
    if (feuilles.length === 0) return res.status(404).json({ error: "Feuille non trouvée" });
    const feuille = feuilles[0];

    // Load designs
    const [designs] = await db.query(
      "SELECT d.* FROM designs d JOIN feuille_designs fd ON d.id = fd.design_id WHERE fd.feuille_id = ?",
      [feuille.id]
    );

    // Build ventilation text
    let tailleQty = "";
    let total = 0;
    if (feuille.ventilation_tailles) {
      const ventilation = typeof feuille.ventilation_tailles === "string"
        ? JSON.parse(feuille.ventilation_tailles)
        : feuille.ventilation_tailles;
      tailleQty = ventilation
        .map((v) => `${v.genre} ${v.taille}: ${v.quantite}${v.personnalisation ? " (" + v.personnalisation + ")" : ""}`)
        .join("\n");
      total = ventilation.reduce((sum, v) => sum + (parseInt(v.quantite) || 0), 0);
    }

    // Payload for n8n (Google Slides template placeholders)
    const payload = {
      CLIENT: feuille.client_name || "",
      DOSSIER: feuille.dossier || "",
      DEVIS: feuille.commande_ref || "",
      EVENT: feuille.date_evenement ? new Date(feuille.date_evenement).toLocaleDateString("fr-FR") : "",
      DATE_EXP: feuille.date_expedition ? new Date(feuille.date_expedition).toLocaleDateString("fr-FR") : "",
      DATECOMMANDE: new Date(feuille.created_at).toLocaleDateString("fr-FR"),
      BODY: feuille.commentaires || "",
      OBSERVATIONS_CONFECTION: feuille.commentaires || "",
      TAILLEQTY: tailleQty,
      TOT: total.toString(),
      DESSIN: designs.map((d) => d.nom).join(", "),
      COULEURS: feuille.couleurs || "",
      NOM_JOB: feuille.nom_job,
      feuille_id: feuille.id,
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    const lienPdf = result.lien_pdf || result.pdf_url || result.url || "";

    if (lienPdf) {
      await db.query("UPDATE feuilles_route SET lien_pdf = ? WHERE id = ?", [lienPdf, feuille.id]);
    }

    res.json({ success: true, lien_pdf: lienPdf });
  } catch (err) {
    console.error("PDF generation error:", err);
    res.status(500).json({ error: "Erreur: " + err.message });
  }
});

module.exports = router;
