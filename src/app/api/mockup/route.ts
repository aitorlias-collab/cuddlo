import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { supabaseAdmin, usuarioDesdeRequest } from '@/lib/supabase-server'
import { subirAR2 } from '@/lib/r2'
import { GEN_CONFIG } from '@/lib/generador-config'
import { avisarTope } from '@/lib/aviso-tope'
import { fotoProducto, type PrendaFoto, type ColorFoto, type CorteFoto } from '@/lib/fotos-producto'

// Foto realista: pone con IA el diseño del cliente sobre la foto de producto de Cuddlo.
// Cada combinación (diseño + prenda + color + corte + tamaño + acabado) se genera una vez y se guarda.

const PRENDAS: PrendaFoto[] = ['camiseta', 'sudadera', 'tote']
const COLORES: ColorFoto[] = ['crema', 'blanco', 'negro']
const CORTES: CorteFoto[] = ['mujer', 'hombre']

const NOMBRE_PRENDA: Record<PrendaFoto, string> = {
  camiseta: 'T-shirt', sudadera: 'crewneck sweatshirt', tote: 'canvas tote bag',
}

const MENSAJES: Record<string, { status: number; error: string }> = {
  LIMIT_USER:   { status: 429, error: 'Has visto muchas fotos hoy. Mañana puedes ver más; el diseño sigue guardado.' },
  LIMIT_GLOBAL: { status: 503, error: 'Ahora mismo hay mucha demanda. Prueba en un rato.' },
  NO_DESIGN:    { status: 404, error: 'No encontramos ese diseño.' },
}

function prompt(prenda: PrendaFoto, tamano: 'pequeno' | 'grande', acabado: 'impreso' | 'bordado', tintaClara: boolean) {
  const zona = prenda === 'tote'
    ? (tamano === 'pequeno' ? 'centered on the front of the bag, about 10 cm wide' : 'centered on the front of the bag, about 22 cm wide')
    : (tamano === 'pequeno' ? "small on the left chest (the wearer's left), about 8 cm wide" : 'large and centered on the chest, about 24 cm wide')
  const tecnica = acabado === 'bordado'
    ? 'as a high-quality machine embroidery with visible thread texture and slight raised stitching'
    : 'as a crisp DTF print that follows the fabric folds and lighting'
  return [
    `Image 1 is a product photo of a Cuddlo ${NOMBRE_PRENDA[prenda]}. Image 2 is a pet design.`,
    `Edit image 1: remove any existing logo or design on the ${NOMBRE_PRENDA[prenda]} and apply the design from image 2 ${zona}, ${tecnica}.`,
    'Reproduce the design faithfully (same shapes, colors and any name text exactly as in image 2). Do not add any other text or logos.',
    tintaClara ? 'The garment is black: render the line work of the design in a light cream color so it is visible.' : '',
    'Keep everything else in image 1 identical: the person, any animal, pose, face, background, lighting, framing and garment color.',
    'Photorealistic, natural, like a real product photo.',
  ].filter(Boolean).join(' ')
}

async function aDataUrl(bytes: ArrayBuffer, tipo: string) {
  return `data:${tipo};base64,${Buffer.from(bytes).toString('base64')}`
}

async function leerFotoProducto(req: NextRequest, ruta: string): Promise<ArrayBuffer> {
  const url = new URL(ruta, req.nextUrl.origin)
  try {
    const { env } = getCloudflareContext()
    const assets = (env as unknown as { ASSETS?: { fetch: (u: string) => Promise<Response> } }).ASSETS
    if (assets) {
      const r = await assets.fetch(url.toString())
      if (r.ok) return r.arrayBuffer()
    }
  } catch { /* fuera de Cloudflare (npm run dev) */ }
  const r = await fetch(url)
  if (!r.ok) throw new Error(`foto de producto ${r.status}`)
  return r.arrayBuffer()
}

export async function POST(req: NextRequest) {
  const user = await usuarioDesdeRequest(req)
  if (!user) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 })
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'No disponible' }, { status: 503 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const designId = typeof body?.designId === 'string' ? body.designId : ''
  const prenda = body?.prenda as PrendaFoto
  const color = (prenda === 'tote' ? 'crema' : body?.color) as ColorFoto
  const corte = (prenda === 'tote' ? 'mujer' : body?.corte) as CorteFoto
  const tamano = body?.tamano === 'grande' ? 'grande' : 'pequeno'
  const acabado = body?.acabado === 'bordado' && prenda !== 'tote' ? 'bordado' : 'impreso'
  if (!/^[0-9a-f-]{36}$/.test(designId) || !PRENDAS.includes(prenda) || !COLORES.includes(color) || !CORTES.includes(corte)) {
    return NextResponse.json({ error: 'Datos no válidos' }, { status: 400 })
  }
  const clave = prenda === 'tote' ? `tote-${tamano}-${acabado}` : `${prenda}-${corte}-${color}-${tamano}-${acabado}`

  const db = supabaseAdmin()
  const { data: claim, error: claimError } = await db.rpc('claim_mockup', {
    p_user: user.id, p_design: designId, p_key: clave,
    p_user_daily: GEN_CONFIG.mockupUserDaily, p_global_daily: GEN_CONFIG.mockupGlobalDaily,
  })
  if (claimError || !claim) {
    const code = Object.keys(MENSAJES).find(k => claimError?.message?.includes(k))
    if (code === 'LIMIT_GLOBAL') await avisarTope(db, 'fotos_prenda', GEN_CONFIG.mockupGlobalDaily)
    if (code) return NextResponse.json({ error: MENSAJES[code].error, code }, { status: MENSAJES[code].status })
    console.error('[mockup] claim error', claimError)
    return NextResponse.json({ error: 'No se ha podido preparar la foto' }, { status: 500 })
  }
  if (claim.cached) return NextResponse.json({ url: claim.cached, cached: true })
  const mockupId: string = claim.id

  const fallar = async (msg: string) => {
    await db.from('mockups').update({ status: 'failed', error: msg.slice(0, 500), completed_at: new Date().toISOString() }).eq('id', mockupId)
    return NextResponse.json({ error: 'No hemos podido crear la foto. Prueba otra vez.' }, { status: 502 })
  }

  try {
    const { data: diseno } = await db.from('designs').select('render_url, style').eq('id', designId).single()
    if (!diseno?.render_url) return await fallar('sin render')

    const [foto, render] = await Promise.all([
      leerFotoProducto(req, fotoProducto(prenda, color, corte)),
      fetch(diseno.render_url).then(r => { if (!r.ok) throw new Error(`render ${r.status}`); return r.arrayBuffer() }),
    ])
    const tintaClara = prenda !== 'tote' && color === 'negro' && diseno.style === 'linea'

    const res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: GEN_CONFIG.model,
        images: [{ image_url: await aDataUrl(foto, 'image/png') }, { image_url: await aDataUrl(render, 'image/png') }],
        prompt: prompt(prenda, tamano, acabado, tintaClara),
        output_format: 'jpeg',
        output_compression: 88,
        quality: GEN_CONFIG.quality,
        size: '1024x1536',
        n: 1,
        safety_identifier: createHash('sha256').update(user.id).digest('hex').slice(0, 64),
      }),
    })
    const json = await res.json().catch(() => null)
    const b64: string | undefined = json?.data?.[0]?.b64_json
    if (!res.ok || !b64) {
      console.error('[mockup] OpenAI error', res.status, json?.error)
      return await fallar(`openai ${res.status}: ${json?.error?.message ?? 'sin imagen'}`)
    }
    const url = await subirAR2(`generador/mockups/${user.id}/${designId}/${clave}.jpg`, Buffer.from(b64, 'base64'), 'image/jpeg')
    await db.from('mockups').update({ status: 'done', image_url: url, completed_at: new Date().toISOString() }).eq('id', mockupId)
    return NextResponse.json({ url, cached: false })
  } catch (err) {
    console.error('[mockup] error', err)
    return await fallar(err instanceof Error ? err.message : String(err))
  }
}
