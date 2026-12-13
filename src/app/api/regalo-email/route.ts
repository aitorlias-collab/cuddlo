import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin, usuarioDesdeRequest } from '@/lib/supabase-server'
import { GEN_CONFIG } from '@/lib/generador-config'

/** Diseños de regalo por dejar el email (una sola vez por cuenta) */
const REGALO = 2

export async function POST(req: NextRequest) {
  const user = await usuarioDesdeRequest(req)
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const db = supabaseAdmin()
  // El email puede estar aún sin confirmar (new_email): vale igual para el regalo
  const { data: completo } = await db.auth.admin.getUserById(user.id)
  const u = completo?.user
  if (!u?.email && !u?.new_email) {
    return NextResponse.json({ error: 'Ese email ya tiene cuenta. Entra con él desde «Ya tengo cuenta».' }, { status: 400 })
  }

  const { data: fila } = await db.from('credit_grants').select('extra, note').eq('user_id', user.id).maybeSingle()
  if (!fila?.note?.includes('email')) {
    await db.from('credit_grants').upsert({
      user_id: user.id,
      extra: (fila?.extra ?? 0) + REGALO,
      note: [fila?.note, 'email'].filter(Boolean).join(', '),
      updated_at: new Date().toISOString(),
    })
  }
  const { data: restantes } = await db.rpc('remaining_generations', { p_user: user.id, p_free_limit: GEN_CONFIG.freeLimit })
  return NextResponse.json({ restantes: restantes ?? 0 })
}
