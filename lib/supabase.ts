import { createClient } from "@supabase/supabase-js"

// Réutilise le projet Supabase de CargoExpress — nouvelles tables préfixées
// fretback_*, RLS dédiée. Voir supabase/migrations/0001_fretback_schema.sql.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
