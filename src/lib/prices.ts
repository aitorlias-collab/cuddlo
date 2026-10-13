// Fuente única de precios de Cuddlo Wear. Debe coincidir siempre con Shopify
// (https://shop.cuddlo.pet/products.json). Todo en céntimos enteros.

export type WearProductId = 'camiseta' | 'sudadera' | 'tote'

export interface ProductPricing {
  priceImpreso: number
  compareAtImpreso: number
  priceBordado: number | null
  compareAtBordado: number | null
}

export const WEAR_PRICES: Record<WearProductId, ProductPricing> = {
  camiseta: { priceImpreso: 2900, compareAtImpreso: 3900, priceBordado: 3900, compareAtBordado: 4900 },
  sudadera: { priceImpreso: 3500, compareAtImpreso: 5500, priceBordado: 4500, compareAtBordado: 6900 },
  tote:     { priceImpreso: 1900, compareAtImpreso: 2500, priceBordado: null, compareAtBordado: null },
}

export const ADDON_NOMBRE_PRICE_CENTS = 699

export const SHIPPING_ES_CENTS = 499
export const SHIPPING_EU_CENTS = 999

export const GIFT_BOX_PRICE_CENTS = 999
export const GIFT_BOX_COMPARE_AT_CENTS = 2500

export const OFERTA_LABEL = 'Oferta de Navidad'
export const OFERTA_LABEL_EN = 'Christmas Offer'

export function bordadoSurchargeCents(product: 'camiseta' | 'sudadera'): number {
  const p = WEAR_PRICES[product]
  return (p.priceBordado ?? p.priceImpreso) - p.priceImpreso
}

export function formatCents(cents: number, locale: 'es-ES' | 'en-GB' = 'es-ES'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100)
}
