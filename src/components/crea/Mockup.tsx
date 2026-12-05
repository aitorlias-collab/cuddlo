'use client'

// Mockup sin IA: silueta de la prenda en SVG + el render encima, en la zona y tamaño elegidos.
// Cuando haya fotos planas de cada prenda, basta con cambiar la silueta por <image> y ajustar ZONAS.

export type Prenda = 'camiseta' | 'sudadera' | 'tote'
export type ColorPrenda = 'crema' | 'blanco' | 'negro'
export type TamanoLogo = 'pequeno' | 'grande'

const TELA: Record<ColorPrenda | 'natural', { fill: string; stroke: string; sombra: string }> = {
  crema:   { fill: '#EFE6D6', stroke: '#C9B99D', sombra: '#E3D7C2' },
  blanco:  { fill: '#FBFAF7', stroke: '#D6D0C4', sombra: '#EEEAE2' },
  negro:   { fill: '#24211F', stroke: '#0F0E0D', sombra: '#1A1817' },
  natural: { fill: '#EDE3CF', stroke: '#C9B99D', sombra: '#E0D4BC' },
}

// Zona de impresión (centro x, y y ancho en unidades del viewBox 400x440)
const ZONAS: Record<Prenda, Record<TamanoLogo, { cx: number; cy: number; w: number }>> = {
  camiseta: { pequeno: { cx: 245, cy: 125, w: 52 }, grande: { cx: 200, cy: 200, w: 140 } },
  sudadera: { pequeno: { cx: 245, cy: 130, w: 52 }, grande: { cx: 200, cy: 205, w: 136 } },
  tote:     { pequeno: { cx: 200, cy: 270, w: 80 }, grande: { cx: 200, cy: 280, w: 160 } },
}

function Silueta({ prenda, color }: { prenda: Prenda; color: ColorPrenda }) {
  const t = TELA[prenda === 'tote' ? 'natural' : color]
  if (prenda === 'tote') {
    return (
      <g>
        <path d="M150 165 C150 60 250 60 250 165" fill="none" stroke={t.stroke} strokeWidth="14" strokeLinecap="round" />
        <path d="M150 165 C150 60 250 60 250 165" fill="none" stroke={t.fill} strokeWidth="10" strokeLinecap="round" />
        <rect x="88" y="150" width="224" height="260" rx="4" fill={t.fill} stroke={t.stroke} strokeWidth="2" />
        <line x1="88" y1="166" x2="312" y2="166" stroke={t.sombra} strokeWidth="2" />
      </g>
    )
  }
  if (prenda === 'camiseta') {
    return (
      <g>
        <path d="M128 42 L166 28 Q200 52 234 28 L272 42 L352 100 L320 146 L288 124 L288 412 L112 412 L112 124 L80 146 L48 100 Z"
          fill={t.fill} stroke={t.stroke} strokeWidth="2" strokeLinejoin="round" />
        <path d="M166 28 Q200 60 234 28" fill="none" stroke={t.stroke} strokeWidth="2" />
        <path d="M112 124 L112 300 M288 124 L288 300" stroke={t.sombra} strokeWidth="2" />
      </g>
    )
  }
  return (
    <g>
      <path d="M126 44 L166 30 Q200 50 234 30 L274 44 Q334 62 350 140 L372 334 L336 342 L300 176 L300 384 L100 384 L100 176 L64 342 L28 334 L50 140 Q66 62 126 44 Z"
        fill={t.fill} stroke={t.stroke} strokeWidth="2" strokeLinejoin="round" />
      <rect x="100" y="384" width="200" height="26" rx="3" fill={t.sombra} stroke={t.stroke} strokeWidth="2" />
      <path d="M166 30 Q200 64 234 30" fill="none" stroke={t.stroke} strokeWidth="3" />
      <path d="M100 176 L100 300 M300 176 L300 300" stroke={t.sombra} strokeWidth="2" />
    </g>
  )
}

export default function Mockup({
  prenda, color, tamano, renderUrl, tintaClara,
}: {
  prenda: Prenda
  color: ColorPrenda
  tamano: TamanoLogo
  renderUrl: string | null
  /** Pinta el render en crema (para línea fina sobre prenda negra) */
  tintaClara?: boolean
}) {
  const z = ZONAS[prenda][tamano]
  return (
    <svg viewBox="0 0 400 440" className="w-full h-auto" role="img"
      aria-label={`Vista previa: ${prenda} ${color}, logo ${tamano === 'pequeno' ? 'pequeño' : 'grande'}`}>
      <defs>
        <filter id="tinta-crema">
          <feColorMatrix type="matrix" values="0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 1 0" />
        </filter>
      </defs>
      <Silueta prenda={prenda} color={color} />
      {renderUrl && (
        <image href={renderUrl} x={z.cx - z.w / 2} y={z.cy - z.w / 2} width={z.w} height={z.w}
          preserveAspectRatio="xMidYMid meet" filter={tintaClara ? 'url(#tinta-crema)' : undefined} />
      )}
    </svg>
  )
}
