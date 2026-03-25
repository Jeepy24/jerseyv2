-- =============================================
-- Jersey Pipeline v2 - Migration SQL
-- Exécuter dans phpMyAdmin sur 1t20xu_jerseyjob
-- =============================================

-- Table settings
CREATE TABLE IF NOT EXISTS settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
('n8n_webhook_odoo', ''),
('n8n_webhook_pdf', ''),
('odoo_api_key', '6e0e3212fcc6d87f5ad5b4c0588a345fded3b4b5'),
('odoo_db', 'jerseycreations'),
('odoo_user', 'admin@jerseycreations.fr'),
('stock_alert_threshold', '5');

-- Nouvelles colonnes commandes
ALTER TABLE commandes ADD COLUMN odoo_order_id VARCHAR(100) DEFAULT NULL;
ALTER TABLE commandes ADD COLUMN body_facture TEXT DEFAULT NULL;

-- Nouvelles colonnes feuilles_route
ALTER TABLE feuilles_route ADD COLUMN ventilation_tailles JSON DEFAULT NULL;

-- Nouvelles colonnes patronage
ALTER TABLE patronage ADD COLUMN visuel_1 VARCHAR(500) DEFAULT NULL;
ALTER TABLE patronage ADD COLUMN visuel_2 VARCHAR(500) DEFAULT NULL;
