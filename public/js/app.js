/* ==========================================================================
   Jersey Pipeline v2 - Client-side JavaScript
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initInlineCreateButtons();
  initConfirmDelete();
  initQRCode();
  initRelationSearch();
  initVentilation();
  initOdooImport();
  initPdfGeneration();
});

/* ==========================================================================
   Relation Search (filter checkboxes)
   ========================================================================== */

function initRelationSearch() {
  document.querySelectorAll(".relation-search").forEach((input) => {
    const targetId = input.dataset.target;
    const list = document.getElementById(targetId);
    if (!list) return;

    input.addEventListener("input", () => {
      const q = input.value.toLowerCase().trim();
      list.querySelectorAll(".checkbox-item").forEach((item) => {
        const text = item.textContent.toLowerCase();
        item.classList.toggle("hidden", q && !text.includes(q));
      });
    });
  });
}

/* ==========================================================================
   Inline Creation Modals
   ========================================================================== */

function initInlineCreateButtons() {
  document.querySelectorAll(".btn-inline-create").forEach((btn) => {
    btn.addEventListener("click", () => {
      const entity = btn.dataset.entity;
      if (entity) openInlineModal(entity);
    });
  });
}

function openInlineModal(entity) {
  const existing = document.getElementById("inline-modal");
  if (existing) existing.remove();

  const config = getEntityConfig(entity);
  if (!config) return;

  const overlay = document.createElement("div");
  overlay.id = "inline-modal";
  overlay.className = "modal-overlay active";

  let fieldsHtml = config.fields
    .map((field) => `
      <div class="form-group">
        <label for="inline-${field.name}">${field.label}</label>
        ${getFieldInput(field)}
      </div>
    `).join("");

  overlay.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h3>${config.title}</h3>
        <button class="modal-close" type="button">&times;</button>
      </div>
      <form id="inline-create-form">
        ${fieldsHtml}
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">Enregistrer</button>
          <button type="button" class="btn modal-cancel">Annuler</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector(".modal-close").addEventListener("click", () => overlay.remove());
  overlay.querySelector(".modal-cancel").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });

  overlay.querySelector("#inline-create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await submitInlineCreate(entity, config, overlay);
  });
}

function getEntityConfig(entity) {
  const configs = {
    articles: {
      title: "Nouvel article",
      endpoint: "/api/articles",
      listId: "articles-list",
      checkboxName: "articles",
      fields: [
        { name: "modele", label: "Modèle", type: "text", required: true },
        { name: "type", label: "Type", type: "text" },
        { name: "code_sage", label: "Code Sage", type: "text" },
      ],
    },
    designs: {
      title: "Nouveau design",
      endpoint: "/api/designs",
      listId: "designs-list",
      checkboxName: "designs",
      fields: [
        { name: "nom", label: "Nom", type: "text", required: true },
        { name: "type", label: "Type", type: "select", options: [
          { value: "Logo", label: "Logo" },
          { value: "Motif", label: "Motif" },
          { value: "Placement", label: "Placement" },
          { value: "Complet", label: "Complet" },
          { value: "Autre", label: "Autre" },
        ]},
      ],
    },
    tissus: {
      title: "Nouveau tissu",
      endpoint: "/api/tissus",
      listId: "tissus-list",
      checkboxName: "tissus",
      fields: [
        { name: "nom", label: "Nom", type: "text", required: true },
        { name: "description", label: "Description", type: "textarea" },
      ],
    },
    patronage: {
      title: "Nouveau patronage",
      endpoint: "/api/patronage",
      listId: "patronage-list",
      checkboxName: "patronage",
      fields: [
        { name: "ref_patronage", label: "Réf. patronage", type: "text", required: true },
        { name: "ref_lectra", label: "Réf. Lectra", type: "text" },
      ],
    },
  };
  return configs[entity] || null;
}

function getFieldInput(field) {
  const req = field.required ? "required" : "";
  if (field.type === "textarea") {
    return `<textarea id="inline-${field.name}" name="${field.name}" class="form-control" rows="3" ${req}></textarea>`;
  }
  if (field.type === "select" && field.options) {
    const opts = field.options.map((o) => `<option value="${o.value}">${o.label}</option>`).join("");
    return `<select id="inline-${field.name}" name="${field.name}" class="form-control" ${req}>${opts}</select>`;
  }
  return `<input type="${field.type || "text"}" id="inline-${field.name}" name="${field.name}" class="form-control" ${req}>`;
}

async function submitInlineCreate(entity, config, overlay) {
  const form = overlay.querySelector("#inline-create-form");
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());

  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "Enregistrement...";

  try {
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: "Erreur serveur" }));
      throw new Error(err.error || "Erreur lors de la création");
    }

    const result = await response.json();

    // Add new checkbox to the corresponding list
    const listEl = document.getElementById(config.listId);
    if (listEl && result.id) {
      const label = document.createElement("label");
      label.className = "checkbox-item";
      label.innerHTML = `<input type="checkbox" name="${config.checkboxName}" value="${result.id}" checked> ${result.label}`;
      listEl.appendChild(label);
    }

    overlay.remove();
  } catch (err) {
    alert(err.message);
    submitBtn.disabled = false;
    submitBtn.textContent = "Enregistrer";
  }
}

/* ==========================================================================
   QR Code Placeholder
   ========================================================================== */

function initQRCode() {
  const qrEl = document.getElementById("qr-code");
  if (qrEl) {
    const url = qrEl.dataset.url;
    if (url) {
      qrEl.textContent = url;
    }
  }
}

/* ==========================================================================
   Confirm Delete
   ========================================================================== */

/* ==========================================================================
   Ventilation Tailles (dynamic rows)
   ========================================================================== */

function initVentilation() {
  const table = document.getElementById("ventilation-table");
  const addBtn = document.getElementById("add-ventilation-row");
  const hiddenInput = document.getElementById("ventilation_tailles_json");
  const totalSpan = document.getElementById("ventilation-total");
  if (!table || !addBtn || !hiddenInput) return;

  const genres = ["Homme", "Femme", "Enfant", "Pièce(s)"];
  const tailles = ["4A","6A","8A","10A","12A","14A","16A","XXS","XS","S","M","L","1XL","2XL","3XL","4XL","5XL","6XL","7XL","Pièce(s)"];
  const tbody = table.querySelector("tbody");

  function addRow(genre, taille, qty, perso) {
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td><select class="form-control v-genre">' + genres.map(g => '<option' + (g === genre ? ' selected' : '') + '>' + g + '</option>').join('') + '</select></td>' +
      '<td><select class="form-control v-taille">' + tailles.map(t => '<option' + (t === taille ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></td>' +
      '<td><input type="number" class="form-control v-qty" min="0" value="' + (qty || 0) + '" style="width:80px;"></td>' +
      '<td><input type="text" class="form-control v-perso" value="' + (perso || '') + '"></td>' +
      '<td><button type="button" class="btn btn-xs btn-danger v-remove">✕</button></td>';
    tbody.appendChild(tr);
    tr.querySelector(".v-remove").addEventListener("click", () => { tr.remove(); updateTotal(); });
    tr.querySelector(".v-qty").addEventListener("input", updateTotal);
  }

  function updateTotal() {
    let total = 0;
    tbody.querySelectorAll(".v-qty").forEach(input => { total += parseInt(input.value) || 0; });
    if (totalSpan) totalSpan.textContent = total;
    const qtyInput = document.getElementById("quantite");
    if (qtyInput) qtyInput.value = total;
    serialize();
  }

  function serialize() {
    const rows = [];
    tbody.querySelectorAll("tr").forEach(tr => {
      rows.push({
        genre: tr.querySelector(".v-genre").value,
        taille: tr.querySelector(".v-taille").value,
        quantite: parseInt(tr.querySelector(".v-qty").value) || 0,
        personnalisation: tr.querySelector(".v-perso").value
      });
    });
    hiddenInput.value = JSON.stringify(rows);
  }

  // Load existing data
  try {
    const existing = JSON.parse(hiddenInput.value || "[]");
    existing.forEach(v => addRow(v.genre, v.taille, v.quantite, v.personnalisation));
    updateTotal();
  } catch (e) {}

  addBtn.addEventListener("click", () => { addRow("Homme", "M", 0, ""); });

  // Serialize before form submit
  const form = table.closest("form");
  if (form) {
    form.addEventListener("submit", () => { serialize(); });
  }
}

/* ==========================================================================
   Odoo Import
   ========================================================================== */

function initOdooImport() {
  const btn = document.getElementById("btn-import-odoo");
  const modal = document.getElementById("odoo-modal");
  if (!btn || !modal) return;

  const loading = document.getElementById("odoo-loading");
  const quotesList = document.getElementById("odoo-quotes-list");
  const cancelBtn = document.getElementById("btn-odoo-cancel");
  const importBtn = document.getElementById("btn-odoo-import-selected");

  btn.addEventListener("click", async () => {
    modal.style.display = "flex";
    loading.style.display = "block";
    quotesList.innerHTML = "";

    try {
      const res = await fetch("/api/odoo/fetch-quotes", { method: "POST" });
      const data = await res.json();
      loading.style.display = "none";

      if (data.error) { quotesList.innerHTML = '<p style="color:#ef4444;">' + data.error + '</p>'; return; }

      const quotes = Array.isArray(data) ? data : (data.quotes || data.data || []);
      if (quotes.length === 0) { quotesList.innerHTML = '<p>Aucun devis trouvé</p>'; return; }

      let html = '<table class="data-table"><thead><tr><th></th><th>N° Devis</th><th>Client</th><th>Lignes</th></tr></thead><tbody>';
      quotes.forEach((q, i) => {
        const lines = q.order_lines || q.lines || [];
        html += '<tr><td><input type="checkbox" class="odoo-quote-check" data-index="' + i + '" checked></td>';
        html += '<td>' + (q.display_name || q.name || '-') + '</td>';
        html += '<td>' + (q.client_name || q.partner_id || '-') + '</td>';
        html += '<td>' + lines.length + '</td></tr>';
      });
      html += '</tbody></table>';
      quotesList.innerHTML = html;
      quotesList._quotes = quotes;
    } catch (err) {
      loading.style.display = "none";
      quotesList.innerHTML = '<p style="color:#ef4444;">Erreur: ' + err.message + '</p>';
    }
  });

  cancelBtn.addEventListener("click", () => { modal.style.display = "none"; });

  importBtn.addEventListener("click", async () => {
    const checks = quotesList.querySelectorAll(".odoo-quote-check:checked");
    const quotes = quotesList._quotes || [];
    const selected = [];
    checks.forEach(cb => { selected.push(quotes[parseInt(cb.dataset.index)]); });

    if (selected.length === 0) { alert("Sélectionnez au moins un devis"); return; }

    importBtn.disabled = true;
    importBtn.textContent = "Import en cours...";

    try {
      const res = await fetch("/api/odoo/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotes: selected })
      });
      const result = await res.json();
      if (result.error) throw new Error(result.error);
      alert(result.imported + " commande(s) importée(s)");
      window.location.reload();
    } catch (err) {
      alert("Erreur: " + err.message);
      importBtn.disabled = false;
      importBtn.textContent = "Importer la sélection";
    }
  });
}

/* ==========================================================================
   PDF Generation
   ========================================================================== */

function initPdfGeneration() {
  const btn = document.getElementById("btn-generate-pdf");
  if (!btn) return;

  btn.addEventListener("click", async () => {
    const feuilleId = btn.dataset.feuilleId;
    btn.disabled = true;
    btn.textContent = "Génération...";

    try {
      const res = await fetch("/api/feuilles/" + feuilleId + "/generate-pdf", { method: "POST" });
      const result = await res.json();
      if (result.error) throw new Error(result.error);

      if (result.lien_pdf) {
        alert("PDF généré !");
        window.location.reload();
      } else {
        alert("PDF généré mais aucun lien retourné");
      }
    } catch (err) {
      alert("Erreur: " + err.message);
    }
    btn.disabled = false;
    btn.textContent = "📄 Générer PDF";
  });
}

/* ==========================================================================
   Confirm Delete
   ========================================================================== */

function initConfirmDelete() {
  document.querySelectorAll(".btn-delete").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (!confirm("Êtes-vous sûr de vouloir supprimer ?")) {
        e.preventDefault();
      }
    });
  });
}
