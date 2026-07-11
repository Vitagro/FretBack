import { createClient } from "@supabase/supabase-js"

// Projet Supabase dédié à FretBack. Voir supabase/migrations/0001_fretback_schema.sql.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
