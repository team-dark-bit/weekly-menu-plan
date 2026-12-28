import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

/** Null si faltan las variables de .env.local. La sesión se guarda en el dispositivo. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
