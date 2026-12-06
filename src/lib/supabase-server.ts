import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'

/** Cliente con la service role: SOLO en el servidor. Nunca importar desde un componente. */
export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase no configurado')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Devuelve el usuario a partir del token "Authorization: Bearer …" o null.
 *  Vale una cuenta anónima (diseñar sin registro) o una con email verificado. */
export async function usuarioDesdeRequest(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (!token) return null
  const { data, error } = await supabaseAdmin().auth.getUser(token)
  if (error || !data.user) return null
  if (data.user.is_anonymous) return data.user
  if (!data.user.email_confirmed_at && !data.user.confirmed_at) return null
  return data.user
}
