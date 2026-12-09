import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { supabaseAdmin, usuarioDesdeRequest } from '@/lib/supabase-server'
import { subirAR2 } from '@/lib/r2'
import { construirPrompt, getEstilo, getEncuadre, limpiarTexto, DETALLE_MAX, NOMBRE_MAX } from '@/lib/estilos'
import { GEN_CONFIG } from '@/lib/generador-config'
import { avisarTope } from '@/lib/aviso-tope'

const TIPOS = ['image/jpeg', 'image/png', 'image/webp']

const MENSAJES: Record<string, { status: number; error: string }> = {
  LIMIT_USER:   { status: 429, error: 'Ya has usado tus diseños gratis. Escríbenos a hello@cuddlo.pet si quieres más.' },
  LIMIT_GLOBAL: { status: 503, error: 'Hoy hay muchísima demanda. Vuelve mañana y tu diseño estará listo en un minuto.' },
  LIMIT_IP:     { status: 429, error: 'Demasiados diseños desde esta conexión hoy. Vuelve mañana.' },
}

export async function POST(req: NextRequest) {
  // 1. Usuario registrado y con email verificado
  const user = await usuarioDesdeRequest(req)
  if (!user) return NextResponse.json({ error: 'Inicia sesión para crear tu diseño' }, { status: 401 })

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: 'El generador aún no está activado' }, { status: 503 })
  }

  // 2. Datos del formulario
  const form = await req.formData()
  const foto = form.get('foto')
  const estilo = getEstilo(form.get('estilo'))
  const detalle = limpiarTexto(form.get('detalle'), DETALLE_MAX)
  const nombre = limpiarTexto(form.get('nombre'), NOMBRE_MAX)
  const encuadre = getEncuadre(form.get('encuadre'))

  if (!(foto instanceof File)) return NextResponse.json({ error: 'Falta la foto' }, { status: 400 })
  if (!TIPOS.includes(foto.type)) return NextResponse.json({ error: 'La foto debe ser JPG, PNG o WebP' }, { status: 400 })
  if (foto.size > GEN_CONFIG.maxPhotoBytes) return NextResponse.json({ error: 'La foto supera 10 MB' }, { status: 400 })
  if (!estilo) return NextResponse.json({ error: 'Elige un estilo' }, { status: 400 })

  const db = supabaseAdmin()
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null

  // 3. Reserva atómica: límite por usuario, tope diario global y por IP
  const { data: designId, error: claimError } = await db.rpc('claim_generation', {
    p_user: user.id, p_style: estilo.id, p_pet_name: nombre || null, p_detail: detalle || null, p_ip: ip,
    p_free_limit: GEN_CONFIG.freeLimit, p_global_daily: GEN_CONFIG.globalDaily, p_ip_daily: GEN_CONFIG.ipDaily,
  })
  if (claimError || !designId) {
    const code = Object.keys(MENSAJES).find(k => claimError?.message?.includes(k))
    if (code === 'LIMIT_GLOBAL') await avisarTope(db, 'disenos', GEN_CONFIG.globalDaily)
    if (code) return NextResponse.json({ error: MENSAJES[code].error, code }, { status: MENSAJES[code].status })
    console.error('[generate] claim error', claimError)
    return NextResponse.json({ error: 'No se ha podido iniciar el diseño' }, { status: 500 })
  }

  const fallar = async (msg: string, status = 502) => {
    await db.from('designs').update({ status: 'failed', error: msg.slice(0, 500), completed_at: new Date().toISOString() }).eq('id', designId)
    return NextResponse.json({ error: 'No hemos podido crear el diseño. No se ha descontado. Prueba otra vez.' }, { status })
  }

  try {
    // 4. Guarda la foto original (la necesitas para producción)
    const bytes = new Uint8Array(await foto.arrayBuffer())
    const ext = foto.type === 'image/png' ? 'png' : foto.type === 'image/webp' ? 'webp' : 'jpg'
    const photoKey = `generador/fotos/${user.id}/${designId}.${ext}`
    await subirAR2(photoKey, bytes, foto.type)

    // 5. Llama a OpenAI con tu plantilla + el detalle del cliente
    const dataUrl = `data:${foto.type};base64,${Buffer.from(bytes).toString('base64')}`
    const res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: GEN_CONFIG.model,
        images: [{ image_url: dataUrl }],
        prompt: construirPrompt(estilo, detalle, encuadre),
        background: 'transparent',
        output_format: 'png',
        quality: GEN_CONFIG.quality,
        size: '1024x1024',
        n: 1,
        safety_identifier: createHash('sha256').update(user.id).digest('hex').slice(0, 64),
      }),
    })
    const json = await res.json().catch(() => null)
    const b64: string | undefined = json?.data?.[0]?.b64_json
    if (!res.ok || !b64) {
      console.error('[generate] OpenAI error', res.status, json?.error)
      return await fallar(`openai ${res.status}: ${json?.error?.message ?? 'sin imagen'}`)
    }

    // 6. Guarda el render y marca el diseño como hecho
    const renderUrl = await subirAR2(`generador/renders/${user.id}/${designId}.png`, Buffer.from(b64, 'base64'), 'image/png')
    await db.from('designs').update({
      status: 'done', photo_key: photoKey, render_url: renderUrl, completed_at: new Date().toISOString(),
    }).eq('id', designId)

    const { data: restantes } = await db.rpc('remaining_generations', { p_user: user.id, p_free_limit: GEN_CONFIG.freeLimit })
    return NextResponse.json({ id: designId, renderUrl, estilo: estilo.id, detalle, nombre, restantes })
  } catch (err) {
    console.error('[generate] error', err)
    return await fallar(err instanceof Error ? err.message : String(err), 500)
  }
}
