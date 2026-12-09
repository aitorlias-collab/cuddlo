import { NextRequest, NextResponse } from 'next/server'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { storefrontServer } from '@/lib/shopify'

// Países donde el checkout y los emails de Shopify van en español. El resto, en inglés.
const PAISES_ES = new Set([
  'ES', 'AD', 'MX', 'AR', 'CO', 'CL', 'PE', 'VE', 'EC', 'GT', 'CU', 'BO', 'DO', 'HN',
  'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'GQ',
])

// País del cliente según Cloudflare (IP). null si no se sabe (p. ej. en local).
function paisCliente(req: NextRequest): string | null {
  let pais: string | undefined
  try { pais = (getCloudflareContext().cf as { country?: string } | undefined)?.country } catch {}
  pais = pais || req.headers.get('cf-ipcountry') || undefined
  return pais && /^[A-Z]{2}$/.test(pais) && pais !== 'XX' && pais !== 'T1' ? pais : null
}

// Proxy a la Storefront API de Shopify (carrito y productos). Solo consultas de lectura y mutaciones de carrito.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { query?: unknown; variables?: unknown } | null
  const query = typeof body?.query === 'string' ? body.query : ''
  if (!query || query.length > 20000) return NextResponse.json({ errors: [{ message: 'Consulta no válida' }] }, { status: 400 })
  // Solo dejamos pasar mutaciones de carrito (nada de cuentas de cliente ni checkouts antiguos)
  if (/\bmutation\b/.test(query) && (!/\bcart\w*/.test(query) || /\b(customer|checkout|shopPay)\w*\s*\(/i.test(query))) {
    return NextResponse.json({ errors: [{ message: 'Operación no permitida' }] }, { status: 403 })
  }
  // El idioma del carrito (checkout y emails del pedido) lo decide el país de procedencia del cliente
  const pais = paisCliente(req)
  const finalQuery = pais
    ? query.replace(/@inContext\(language: [A-Z]{2}\)/, `@inContext(language: ${PAISES_ES.has(pais) ? 'ES' : 'EN'})`)
    : query
  const json = await storefrontServer(finalQuery, (body?.variables as Record<string, unknown>) ?? {})
  return NextResponse.json(json)
}
