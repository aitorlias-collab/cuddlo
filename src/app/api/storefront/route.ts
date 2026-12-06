import { NextRequest, NextResponse } from 'next/server'
import { storefrontServer } from '@/lib/shopify'

// Proxy a la Storefront API de Shopify (carrito y productos). Solo consultas de lectura y mutaciones de carrito.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { query?: unknown; variables?: unknown } | null
  const query = typeof body?.query === 'string' ? body.query : ''
  if (!query || query.length > 20000) return NextResponse.json({ errors: [{ message: 'Consulta no válida' }] }, { status: 400 })
  // Solo dejamos pasar mutaciones de carrito (nada de cuentas de cliente ni checkouts antiguos)
  if (/\bmutation\b/.test(query) && (!/\bcart\w*/.test(query) || /\b(customer|checkout|shopPay)\w*\s*\(/i.test(query))) {
    return NextResponse.json({ errors: [{ message: 'Operación no permitida' }] }, { status: 403 })
  }
  const json = await storefrontServer(query, (body?.variables as Record<string, unknown>) ?? {})
  return NextResponse.json(json)
}
