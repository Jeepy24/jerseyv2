-- Jersey Pipeline v2 - Schema complet (MySQL)

-- =============================================
-- TABLE: users
-- =============================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'operator') DEFAULT 'operator',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default admin user (password: admin123)
INSERT IGNORE INTO users (name, email, password, role) VALUES
('Admin', 'admin@jersey.com', '$2b$10$z2WgKiayg0bmL6EryXB/3OTOye35mhb8axNCLNu6GLjUs0V/eTYmq', 'admin');

-- =============================================
-- TABLE: commandes (remplace orders)
-- =============================================
CREATE TABLE IF NOT EXISTS commandes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(50) NOT NULL UNIQUE,
    client VARCHAR(200) NOT NULL,
    dossier VARCHAR(200),
    notes TEXT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- =============================================
-- TABLE: articles
-- =============================================
CREATE TABLE IF NOT EXISTS articles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    modele VARCHAR(150) NOT NULL,
    type VARCHAR(100),
    notes TEXT,
    code_sage VARCHAR(50),
    visuel VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- TABLE: designs
-- =============================================
CREATE TABLE IF NOT EXISTS designs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    type ENUM('Logo', 'Motif', 'Placement', 'Complet', 'Autre') DEFAULT 'Autre',
    fichier_source VARCHAR(500),
    visuel VARCHAR(500),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- TABLE: tissus
-- =============================================
CREATE TABLE IF NOT EXISTS tissus (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    description TEXT,
    stock DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- TABLE: patronage
-- =============================================
CREATE TABLE IF NOT EXISTS patronage (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ref_patronage VARCHAR(100) NOT NULL,
    ref_lectra VARCHAR(100),
    ancien_nom VARCHAR(200),
    fichier_illustrator VARCHAR(500),
    dossier VARCHAR(300),
    notes_placement TEXT,
    temps_minutes INT DEFAULT 0,
    temps_secondes INT DEFAULT 0,
    temps_total DECIMAL(10,2) AS (temps_minutes + temps_secondes / 60.0) STORED,
    consommation_tissu DECIMAL(10,3) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- TABLE: feuilles_route (table centrale)
-- =============================================
CREATE TABLE IF NOT EXISTS feuilles_route (
    id INT AUTO_INCREMENT PRIMARY KEY,
    commande_id INT NOT NULL,
    nom_job VARCHAR(300) NOT NULL,
    date_evenement DATE,
    date_expedition DATE,
    statut ENUM('En attente', 'En cours', 'Termine', 'Expedie') DEFAULT 'En attente',
    couleurs VARCHAR(300),
    quantite INT DEFAULT 0,
    categorie VARCHAR(150),
    commentaires TEXT,
    lien_pdf VARCHAR(500),

    -- Pipeline : 5 etapes (boolean + responsable)
    step_infographie TINYINT(1) DEFAULT 0,
    resp_infographie INT,
    step_coupe TINYINT(1) DEFAULT 0,
    resp_coupe INT,
    step_facon TINYINT(1) DEFAULT 0,
    resp_facon INT,
    step_expedition TINYINT(1) DEFAULT 0,
    resp_expedition INT,

    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (commande_id) REFERENCES commandes(id) ON DELETE CASCADE,
    FOREIGN KEY (resp_infographie) REFERENCES users(id),
    FOREIGN KEY (resp_coupe) REFERENCES users(id),
    FOREIGN KEY (resp_facon) REFERENCES users(id),
    FOREIGN KEY (resp_expedition) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- =============================================
-- JUNCTION TABLES
-- =============================================
CREATE TABLE IF NOT EXISTS feuille_articles (
    feuille_id INT NOT NULL,
    article_id INT NOT NULL,
    quantite INT DEFAULT 1,
    PRIMARY KEY (feuille_id, article_id),
    FOREIGN KEY (feuille_id) REFERENCES feuilles_route(id) ON DELETE CASCADE,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS feuille_tissus (
    feuille_id INT NOT NULL,
    tissu_id INT NOT NULL,
    metrage DECIMAL(10,3),
    PRIMARY KEY (feuille_id, tissu_id),
    FOREIGN KEY (feuille_id) REFERENCES feuilles_route(id) ON DELETE CASCADE,
    FOREIGN KEY (tissu_id) REFERENCES tissus(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS feuille_designs (
    feuille_id INT NOT NULL,
    design_id INT NOT NULL,
    PRIMARY KEY (feuille_id, design_id),
    FOREIGN KEY (feuille_id) REFERENCES feuilles_route(id) ON DELETE CASCADE,
    FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS feuille_patronage (
    feuille_id INT NOT NULL,
    patronage_id INT NOT NULL,
    PRIMARY KEY (feuille_id, patronage_id),
    FOREIGN KEY (feuille_id) REFERENCES feuilles_route(id) ON DELETE CASCADE,
    FOREIGN KEY (patronage_id) REFERENCES patronage(id) ON DELETE CASCADE
);

-- =============================================
-- TABLE: feuille_history (remplace order_history)
-- =============================================
CREATE TABLE IF NOT EXISTS feuille_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    feuille_id INT NOT NULL,
    field_changed VARCHAR(100),
    old_value TEXT,
    new_value TEXT,
    changed_by INT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (feuille_id) REFERENCES feuilles_route(id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

-- =============================================
-- Nettoyage anciennes tables (si migration)
-- =============================================
DROP TABLE IF EXISTS order_history;
DROP TABLE IF EXISTS orders;
