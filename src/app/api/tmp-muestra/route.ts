// TEMPORAL: solo para preparar las muestras de estilos. Se borra antes de fusionar.
import { NextRequest, NextResponse } from 'next/server'
import { usuarioDesdeRequest } from '@/lib/supabase-server'
import { subirAR2 } from '@/lib/r2'

const DUENO = '137a5f51-2ee2-4fb0-aa61-23d5db479506'
const IDS = ['linea', 'acuarela', 'plano', 'silueta', 'cartoon', 'pop', 'noble', 'lapiz', 'navidad']

export async function GET(req: NextRequest) {
  const f = req.nextUrl.searchParams.get('f') ?? ''
  if (!/^[0-9a-f-]{36}\.png$/.test(f)) return new NextResponse('no', { status: 400 })
  const r = await fetch(`${process.env.R2_PUBLIC_URL}/generador/renders/${DUENO}/${f}`)
  return new NextResponse(r.body, { status: r.status, headers: { 'content-type': 'image/png' } })
}

export async function POST(req: NextRequest) {
  const user = await usuarioDesdeRequest(req)
  if (!user || user.id !== DUENO) return new NextResponse('no', { status: 403 })
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!IDS.includes(id)) return new NextResponse('no', { status: 400 })
  const buf = new Uint8Array(await req.arrayBuffer())
  if (buf.length > 300_000) return new NextResponse('grande', { status: 413 })
  const url = await subirAR2(`generador/muestras/${id}.webp`, buf, 'image/webp')
  return NextResponse.json({ url })
}
