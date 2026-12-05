// Fotos de producto reales (public/images) sobre las que la IA coloca el diseño del cliente.
export type PrendaFoto = 'camiseta' | 'sudadera' | 'tote'
export type ColorFoto = 'crema' | 'blanco' | 'negro'
export type CorteFoto = 'mujer' | 'hombre'

const COLOR_ARCHIVO: Record<ColorFoto, string> = { crema: 'crema', blanco: 'blanca', negro: 'negra' }

export function fotoProducto(prenda: PrendaFoto, color: ColorFoto, corte: CorteFoto): string {
  if (prenda === 'tote') return '/images/wear-totebag-producto.png'
  return `/images/wear-${prenda}-${corte}-${COLOR_ARCHIVO[color]}.png`
}
