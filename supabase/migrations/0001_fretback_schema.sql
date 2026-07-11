-- ════════════════════════════════════════════════════════════════════════════
-- FretBack — schéma initial (4 tables, préfixe fretback_)
-- ════════════════════════════════════════════════════════════════════════════
--
-- Réutilise le projet Supabase existant de CargoExpress. L'app n'a pas de
-- backend serveur (export statique + clé anon, même principe que CargoExpress
-- lib/storage.ts::mirrorProfileToSupabase) : pas de vraie session Supabase
-- Auth, donc pas de auth.uid() à utiliser dans les policies. La sécurité
-- réelle repose sur le fait que les données de cette marketplace (retours
-- disponibles, affectations) sont censées être largement visibles entre
-- transporteurs/clients/admin — pas un ERP interne à cloisonner strictement.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.fretback_profiles (
  id          UUID PRIMARY KEY,
  nom         TEXT NOT NULL,
  telephone   TEXT NOT NULL,
  email       TEXT,
  role        TEXT NOT NULL CHECK (role IN ('client','transporteur','admin')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fretback_vehicules (
  id               UUID PRIMARY KEY,
  transporteur_id  UUID NOT NULL REFERENCES public.fretback_profiles(id) ON DELETE CASCADE,
  type             TEXT NOT NULL CHECK (type IN ('camion','semi_remorque')),
  capacite_kg      NUMERIC NOT NULL,
  capacite_m3      NUMERIC NOT NULL DEFAULT 0,
  plaque           TEXT NOT NULL,
  photo_url        TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fretback_retours (
  id                       UUID PRIMARY KEY,
  transporteur_id          UUID NOT NULL REFERENCES public.fretback_profiles(id) ON DELETE CASCADE,
  transporteur_nom         TEXT NOT NULL,
  transporteur_telephone   TEXT NOT NULL,
  vehicule_id              UUID NOT NULL REFERENCES public.fretback_vehicules(id) ON DELETE CASCADE,
  vehicule_type            TEXT NOT NULL,
  capacite_kg              NUMERIC NOT NULL,
  capacite_m3              NUMERIC NOT NULL DEFAULT 0,
  origine                  JSONB NOT NULL,
  destination               JSONB NOT NULL,
  date_dispo               DATE NOT NULL,
  prix_suggere             NUMERIC NOT NULL,
  statut                   TEXT NOT NULL DEFAULT 'disponible' CHECK (statut IN ('disponible','reserve','affecte','termine','annule')),
  notes                    TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fretback_retours_statut ON public.fretback_retours (statut);
CREATE INDEX IF NOT EXISTS idx_fretback_retours_transporteur ON public.fretback_retours (transporteur_id);

CREATE TABLE IF NOT EXISTS public.fretback_affectations (
  id                  UUID PRIMARY KEY,
  retour_id           UUID NOT NULL REFERENCES public.fretback_retours(id) ON DELETE CASCADE,
  client_id           TEXT NOT NULL, -- peut être un profil réel ou "manuel-<uuid>" (client négocié par admin, non inscrit)
  client_nom          TEXT NOT NULL,
  client_telephone    TEXT NOT NULL,
  cargo_description   TEXT NOT NULL,
  poids_kg            NUMERIC,
  volume_m3           NUMERIC,
  prix                NUMERIC NOT NULL,
  statut              TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','confirmee','en_cours','terminee','annulee')),
  cree_par            TEXT NOT NULL CHECK (cree_par IN ('client','admin')),
  admin_id            UUID REFERENCES public.fretback_profiles(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fretback_affectations_retour ON public.fretback_affectations (retour_id);
CREATE INDEX IF NOT EXISTS idx_fretback_affectations_client ON public.fretback_affectations (client_id);

-- ── RLS : accès anon large (pas de session Supabase Auth réelle, cf. note
--    en tête de fichier), forcée sur les 4 tables. ────────────────────────────
ALTER TABLE public.fretback_profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_profiles      FORCE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_vehicules     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_vehicules     FORCE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_retours       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_retours       FORCE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_affectations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fretback_affectations  FORCE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.fretback_profiles     TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fretback_vehicules    TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fretback_retours      TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fretback_affectations TO anon, authenticated;

DROP POLICY IF EXISTS anon_all ON public.fretback_profiles;
CREATE POLICY anon_all ON public.fretback_profiles FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS anon_all ON public.fretback_vehicules;
CREATE POLICY anon_all ON public.fretback_vehicules FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS anon_all ON public.fretback_retours;
CREATE POLICY anon_all ON public.fretback_retours FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS anon_all ON public.fretback_affectations;
CREATE POLICY anon_all ON public.fretback_affectations FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

COMMIT;
