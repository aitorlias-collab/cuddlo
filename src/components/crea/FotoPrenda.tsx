'use client'

// Vista previa gratis: pone el diseño sobre la foto real de la prenda en el navegador (sin IA, sin coste).
import { useEffect, useRef } from 'react'
import { fotoProducto } from '@/lib/fotos-producto'
import type { Prenda, ColorPrenda, TamanoLogo } from './Mockup'

interface Punto { x: number; y: number }
interface Zona extends Punto { w: number }
interface Foto { w: number; h: number; logo: Punto; pequeno: Zona; grande: Zona }

// Zonas medidas a mano sobre cada foto (fracciones del ancho y alto). "logo" es el logo que ya trae la foto y se tapa.
const FOTOS: Record<string, Foto> = {
  'camiseta-hombre-blanca': { w: 1086, h: 1448, logo: { x: 0.57, y: 0.2906 }, pequeno: { x: 0.57, y: 0.2906, w: 0.07 }, grande: { x: 0.5, y: 0.375, w: 0.22 } },
  'camiseta-hombre-crema': { w: 1122, h: 1402, logo: { x: 0.75, y: 0.5202 }, pequeno: { x: 0.75, y: 0.5202, w: 0.09 }, grande: { x: 0.67, y: 0.5802, w: 0.3 } },
  'camiseta-hombre-negra': { w: 1086, h: 1448, logo: { x: 0.69, y: 0.4969 }, pequeno: { x: 0.69, y: 0.4969, w: 0.08 }, grande: { x: 0.73, y: 0.5344, w: 0.26 } },
  'camiseta-mujer-blanca': { w: 1086, h: 1448, logo: { x: 0.65, y: 0.2906 }, pequeno: { x: 0.65, y: 0.2906, w: 0.07 }, grande: { x: 0.57, y: 0.375, w: 0.26 } },
  'camiseta-mujer-crema': { w: 1122, h: 1402, logo: { x: 0.74, y: 0.4702 }, pequeno: { x: 0.74, y: 0.4702, w: 0.07 }, grande: { x: 0.68, y: 0.5202, w: 0.22 } },
  'camiseta-mujer-negra': { w: 1122, h: 1402, logo: { x: 0.46, y: 0.4502 }, pequeno: { x: 0.46, y: 0.4502, w: 0.07 }, grande: { x: 0.43, y: 0.4802, w: 0.24 } },
  'sudadera-hombre-blanca': { w: 1086, h: 1448, logo: { x: 0.59, y: 0.375 }, pequeno: { x: 0.59, y: 0.375, w: 0.07 }, grande: { x: 0.52, y: 0.4219, w: 0.22 } },
  'sudadera-hombre-crema': { w: 1024, h: 1536, logo: { x: 0.66, y: 0.45 }, pequeno: { x: 0.66, y: 0.45, w: 0.07 }, grande: { x: 0.58, y: 0.4667, w: 0.24 } },
  'sudadera-hombre-negra': { w: 1086, h: 1448, logo: { x: 0.52, y: 0.45 }, pequeno: { x: 0.52, y: 0.45, w: 0.07 }, grande: { x: 0.5, y: 0.4969, w: 0.26 } },
  'sudadera-mujer-blanca': { w: 1122, h: 1402, logo: { x: 0.6, y: 0.5902 }, pequeno: { x: 0.6, y: 0.5902, w: 0.07 }, grande: { x: 0.55, y: 0.5802, w: 0.22 } },
  'sudadera-mujer-crema': { w: 1122, h: 1402, logo: { x: 0.7, y: 0.5702 }, pequeno: { x: 0.7, y: 0.5702, w: 0.07 }, grande: { x: 0.64, y: 0.5802, w: 0.24 } },
  'sudadera-mujer-negra': { w: 1122, h: 1402, logo: { x: 0.54, y: 0.5602 }, pequeno: { x: 0.54, y: 0.5602, w: 0.07 }, grande: { x: 0.5, y: 0.5802, w: 0.24 } },
  'totebag-producto': { w: 1122, h: 1402, logo: { x: 0.46, y: 0.5302 }, pequeno: { x: 0.46, y: 0.5302, w: 0.12 }, grande: { x: 0.48, y: 0.5802, w: 0.34 } },
}

const ANCHO = 900

function cargar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src })
}

export default function FotoPrenda({ prenda, color, corte, tamano, renderUrl, tintaClara, className }: {
  prenda: Prenda; color: ColorPrenda; corte: 'mujer' | 'hombre'; tamano: TamanoLogo
  renderUrl: string | null; tintaClara?: boolean; className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const src = fotoProducto(prenda, color, corte)
  const clave = src.replace('/images/wear-', '').replace('.png', '')
  const foto = FOTOS[clave]
  const zona = foto?.[tamano]

  useEffect(() => {
    let vivo = true
    const canvas = ref.current
    if (!canvas || !foto || !zona) return
    ;(async () => {
      const base = await cargar(src)
      const render = renderUrl ? await cargar(renderUrl).catch(() => null) : null
      if (!vivo) return
      const W = ANCHO, H = Math.round(ANCHO * foto.h / foto.w)
      canvas.width = W; canvas.height = H
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(base, 0, 0, W, H)
      if (!render) return

      // 1. Tapa el logo que trae la foto con el color de la tela de alrededor
      const lx = foto.logo.x * W, ly = foto.logo.y * H, r = W * 0.03
      let tela = color === 'negro' ? 'rgb(30,28,27)' : 'rgb(238,232,222)'
      try {
        const d = ctx.getImageData(Math.round(lx - r * 1.8), Math.round(ly - r * 1.8), Math.round(r * 3.6), Math.round(r * 3.6)).data
        let rr = 0, gg = 0, bb = 0, n = 0
        for (let i = 0; i < d.length; i += 4) {
          const px = (i / 4) % Math.round(r * 3.6), py = Math.floor(i / 4 / Math.round(r * 3.6))
          const dx = px - r * 1.8, dy = py - r * 1.8
          if (dx * dx + dy * dy < r * r * 2.2) continue
          rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++
        }
        if (n) tela = `rgb(${Math.round(rr / n)},${Math.round(gg / n)},${Math.round(bb / n)})`
      } catch { /* sin acceso a píxeles: usamos el color por defecto */ }
      const grad = ctx.createRadialGradient(lx, ly, r * 0.6, lx, ly, r * 1.5)
      grad.addColorStop(0, tela); grad.addColorStop(1, tela.replace('rgb', 'rgba').replace(')', ',0)'))
      ctx.fillStyle = grad
      ctx.beginPath(); ctx.arc(lx, ly, r * 1.5, 0, Math.PI * 2); ctx.fill()

      // 2. Pone el diseño en la zona elegida
      const s = zona.w * W, x = zona.x * W - s / 2, y = zona.y * H - s / 2
      let capa: CanvasImageSource = render
      if (tintaClara) {
        const t = document.createElement('canvas'); t.width = t.height = 512
        const tc = t.getContext('2d')!
        tc.drawImage(render, 0, 0, 512, 512)
        tc.globalCompositeOperation = 'source-in'; tc.fillStyle = '#F4EDE0'; tc.fillRect(0, 0, 512, 512)
        capa = t
      }
      ctx.globalCompositeOperation = color === 'negro' && prenda !== 'tote' ? 'source-over' : 'multiply'
      ctx.globalAlpha = 0.95
      ctx.drawImage(capa, x, y, s, s)
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    })().catch(() => {})
    return () => { vivo = false }
  }, [src, renderUrl, tamano, tintaClara, color, prenda, foto, zona])

  return (
    <canvas ref={ref} role="img" aria-label="Tu diseño en la prenda" className={className}
      style={{ objectFit: 'cover', objectPosition: zona ? `${zona.x * 100}% ${zona.y * 100}%` : 'center' }} />
  )
}
