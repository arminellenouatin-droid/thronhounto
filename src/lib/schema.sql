-- ==========================================================
-- THRON HOUNTO - Database Schema for Neon PostgreSQL
-- Version 1.0 - Lot 0 & 1 MVP
-- ==========================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Courants Spirituels (3 courants officiels non modifiables)
CREATE TABLE IF NOT EXISTS courants (
    id VARCHAR(50) PRIMARY KEY,
    nom VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insertion des 3 courants confirmés
INSERT INTO courants (id, nom, description) VALUES
    ('alafia', 'Thron kpeto deka alafia', 'Premier courant de pensée au sein de la communauté Thron'),
    ('gokawodja', 'Thron kpeto deka gokawodja', 'Deuxième courant traditionnel majeur de la communauté Thron'),
    ('ve', 'Thron kpeto vé', 'Troisième courant spirituel de la communauté Thron')
ON CONFLICT (id) DO NOTHING;

-- 2. Grades (Hommes et Femmes - données configurables en base)
CREATE TABLE IF NOT EXISTS grades (
    id VARCHAR(50) PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    sexe VARCHAR(10) CHECK (sexe IN ('homme', 'femme')),
    rang INTEGER NOT NULL,
    est_tete_eligible BOOLEAN DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO grades (id, nom, sexe, rang, est_tete_eligible, description) VALUES
    -- Hommes (ordre hiérarchique officiel)
    ('h_atinkindouvi', 'Atinkindouvi', 'homme', 1, FALSE, 'Premier grade initiatique'),
    ('h_kpindjigan', 'Kpindjigan', 'homme', 2, FALSE, 'Second grade initiatique'),
    ('h_hounnon_do_alidji', 'Hounnon do alidji', 'homme', 3, FALSE, 'Bientôt Hounnon, ayant déjà rempli les conditions'),
    ('h_hounnon', 'Hounnon', 'homme', 4, TRUE, 'Détenteur d un hounto, grade minimum pour être tête de branche'),
    ('h_hounnongan', 'Hounnongan', 'homme', 5, TRUE, 'Hounnon de grade supérieur'),
    ('h_hounnongangan', 'Hounnongangan', 'homme', 6, TRUE, 'Dignitaire spirituel'),
    ('h_hounnongan_daho', 'Hounnongan daho', 'homme', 7, TRUE, 'Grand dignitaire spirituel'),
    ('h_togbe', 'Togbe', 'homme', 8, TRUE, 'Titre honorifique et d autorité'),
    ('h_togbegan', 'Togbegan', 'homme', 9, TRUE, 'Grand dignitaire Togbe'),
    ('h_togbegagangan', 'Togbegagangan', 'homme', 10, TRUE, 'Haut dignitaire'),
    ('h_togbegan_daho', 'Togbegan daho', 'homme', 11, TRUE, 'Rang spirituel suprême'),
    -- Femmes
    ('f_atinkindouvi', 'Atinkindouvi', 'femme', 1, FALSE, 'Première affiliation féminine'),
    ('f_kpezinvi', 'Kpezinvi', 'femme', 2, FALSE, 'Second palier'),
    ('f_tassinon', 'Tassinon', 'femme', 3, FALSE, 'Dignitaire féminine'),
    ('f_hounonsi', 'Hounonsi', 'femme', 4, TRUE, 'Épouse pratiquante de Hounnon'),
    ('f_konfonon', 'Konfonon', 'femme', 5, TRUE, 'Épouse détentrice du fétiche Confo')
ON CONFLICT (id) DO NOTHING;

-- 3. Lignées et Temples
CREATE TABLE IF NOT EXISTS lignees (
    id VARCHAR(100) PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    courant_id VARCHAR(50) REFERENCES courants(id),
    fondateur_nom VARCHAR(250) NOT NULL,
    est_fondateur_decede BOOLEAN DEFAULT TRUE,
    chef_actuel_nom VARCHAR(250) NOT NULL,
    formule_abonnement VARCHAR(50) DEFAULT 'Togounkpevi',
    description TEXT,
    communaute_nombre INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3b. Temples et localisations structurées
CREATE TABLE IF NOT EXISTS temples (
    id VARCHAR(100) PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    lignee_id VARCHAR(100) REFERENCES lignees(id),
    responsable_nom VARCHAR(200) NOT NULL,
    grade_responsable VARCHAR(100),
    branche_parente_nom VARCHAR(200),
    pays VARCHAR(100) NOT NULL DEFAULT 'Bénin',
    departement VARCHAR(100),
    commune VARCHAR(100),
    arrondissement VARCHAR(100),
    quartier VARCHAR(150),
    lien_localisation TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_temples_lignee ON temples(lignee_id);
CREATE INDEX IF NOT EXISTS idx_temples_commune ON temples(commune);

-- 4. Utilisateurs et Profils Spirituels
CREATE TABLE IF NOT EXISTS utilisateurs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    telephone VARCHAR(50) UNIQUE,
    email VARCHAR(150) UNIQUE,
    password_hash TEXT,
    role VARCHAR(50) DEFAULT 'visitor' CHECK (role IN ('visitor', 'member', 'seller', 'lineage_admin', 'master_admin')),
    type_compte VARCHAR(50) CHECK (type_compte IN ('visiteur', 'membre_lignee', 'hounto')),
    lignee_id VARCHAR(100) REFERENCES lignees(id),
    temple_id VARCHAR(100),
    affiliation VARCHAR(50) CHECK (affiliation IN ('Hounvi', 'Assi', 'Vidjidji', 'Fondateur', 'Tete')),
    grade_id VARCHAR(50) REFERENCES grades(id),
    sexe VARCHAR(10) CHECK (sexe IN ('homme', 'femme')),
    maitre_id UUID REFERENCES utilisateurs(id),
    pere_direct_id UUID REFERENCES utilisateurs(id),
    statut_validation VARCHAR(50) DEFAULT 'en_attente' CHECK (statut_validation IN ('valide', 'en_attente', 'rejete')),
    geolocalisation_latitude NUMERIC(10, 7),
    geolocalisation_longitude NUMERIC(10, 7),
    geolocalisation_adresse TEXT,
    wallet_solde_fcfa BIGINT DEFAULT 0,
    photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index de performance et conformité
CREATE INDEX IF NOT EXISTS idx_utilisateurs_lignee ON utilisateurs(lignee_id);
CREATE INDEX IF NOT EXISTS idx_utilisateurs_grade ON utilisateurs(grade_id);
CREATE INDEX IF NOT EXISTS idx_utilisateurs_maitre ON utilisateurs(maitre_id);

-- ==========================================================
-- LOT 2 : FINANCES, WALLET, ABONNEMENTS ET LEDGER (Sections 8.9 & 9)
-- ==========================================================

-- 5. Grand livre comptable (Ledger immuable à double entrée)
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES utilisateurs(id),
    lignee_id VARCHAR(100) REFERENCES lignees(id),
    type_operation VARCHAR(50) CHECK (type_operation IN ('recharge', 'abonnement_lignee', 'cotisation', 'tontine', 'vente_marketplace', 'commission_plateforme', 'retrait')),
    montant_brut_fcfa BIGINT NOT NULL CHECK (montant_brut_fcfa > 0),
    commission_plateforme_fcfa BIGINT DEFAULT 0 CHECK (commission_plateforme_fcfa >= 0),
    montant_net_fcfa BIGINT NOT NULL,
    solde_avant_fcfa BIGINT NOT NULL,
    solde_apres_fcfa BIGINT NOT NULL,
    reference_externe VARCHAR(150) UNIQUE, -- Idempotence Kkiapay ou MTN
    methode_paiement VARCHAR(50) DEFAULT 'kkiapay_mobile_money',
    statut VARCHAR(30) DEFAULT 'succes' CHECK (statut IN ('succes', 'en_cours', 'echoue', 'annule')),
    description TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index pour audit financier et requêtes rapides
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_lignee ON wallet_transactions(lignee_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_created ON wallet_transactions(created_at);

-- 6. Abonnements des Lignées (Section 9.1)
CREATE TABLE IF NOT EXISTS abonnements_lignees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lignee_id VARCHAR(100) REFERENCES lignees(id) NOT NULL,
    souscripteur_id UUID REFERENCES utilisateurs(id) NOT NULL,
    formule VARCHAR(50) CHECK (formule IN ('Togounkpevi', 'Togoundaho', 'Assiata')),
    cycle VARCHAR(20) CHECK (cycle IN ('mensuel', 'annuel')),
    prix_fcfa BIGINT NOT NULL,
    date_debut TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    date_echeance TIMESTAMP WITH TIME ZONE NOT NULL,
    statut VARCHAR(30) DEFAULT 'actif' CHECK (statut IN ('actif', 'delai_grace', 'suspendu', 'expire')),
    prelevement_auto_wallet BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_abonnements_lignee ON abonnements_lignees(lignee_id);

-- 7. Demandes de Retrait (Section 8.9)
CREATE TABLE IF NOT EXISTS retraits_demandes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES utilisateurs(id) NOT NULL,
    lignee_id VARCHAR(100) REFERENCES lignees(id),
    montant_fcfa BIGINT NOT NULL CHECK (montant_fcfa >= 2000),
    telephone_beneficiaire VARCHAR(50) NOT NULL,
    operateur VARCHAR(50) CHECK (operateur IN ('MTN', 'MOOV', 'CELTIIS')),
    statut VARCHAR(30) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'valide_admin', 'paye', 'rejete')),
    date_demande TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    date_traitement TIMESTAMP WITH TIME ZONE
);
