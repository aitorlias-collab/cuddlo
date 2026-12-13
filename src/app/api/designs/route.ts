import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin, usuarioDesdeRequest } from '@/lib/supabase-server'
import { GEN_CONFIG } from '@/lib/generador-config'

/** Mis diseños + cuántos renders me quedan */
export async function GET(req: NextRequest) {
  const user = await usuarioDesdeRequest(req)
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const db = supabaseAdmin()
  const [{ data: designs }, { data: restantes }, { data: regalo }] = await Promise.all([
    db.from('designs')
      .select('id, style, pet_name, detail, render_url, created_at')
      .eq('user_id', user.id).eq('status', 'done')
      .order('created_at', { ascending: false }).limit(20),
    db.rpc('remaining_generations', { p_user: user.id, p_free_limit: GEN_CONFIG.freeLimit }),
    db.from('credit_grants').select('note').eq('user_id', user.id).maybeSingle(),
  ])
  // ¿Puede pedir aún los 2 diseños de regalo por dejar su email?
  const regaloEmail = !regalo?.note?.includes('email')

  return NextResponse.json({ designs: designs ?? [], restantes: restantes ?? 0, limite: GEN_CONFIG.freeLimit, regaloEmail })
}
