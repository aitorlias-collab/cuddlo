import { NextRequest, NextResponse } from 'next/server'
import { storefrontServer } from '@/lib/shopify'

// Proxy a la Storefront API de Shopify (carrito y productos). Solo consultas de lectura y mutaciones de carrito.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { query?: unknown; variables?: unknown } | null
  const query = typeof body?.query === 'string' ? body.query : ''
  if (!query || query.length > 20000) return NextResponse.json({ errors: [{ message: 'Consulta no válida' }] }, { status: 400 })
  const mutaciones = [...query.matchAll(/\b(\w+)\s*\(/g)].map(m => m[1])
  if (/\bmutation\b/.test(query) && !mutaciones.some(m => m.startsWith('cart'))) {
    return NextResponse.json({ errors: [{ message: 'Operación no permitida' }] }, { status: 403 })
  }
  const json = await storefrontServer(query, (body?.variables as Record<string, unknown>) ?? {})
  return NextResponse.json(json)
}
