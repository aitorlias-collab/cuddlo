'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { volarAlCarrito } from '@/lib/volar-al-carrito'
import type { Session } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { ESTILOS_PUBLICOS, ENCUADRES, SUGERENCIAS, DETALLE_MAX, NOMBRE_MAX, type EstiloId, type Encuadre } from '@/lib/estilos-publicos'
import { WEAR_PRICES, formatCents } from '@/lib/prices'
import { getWearVariantId } from '@/lib/shopify'
import { useCart } from '@/context/CartContext'
import { medir } from '@/lib/medir'
import AuthPanel from './AuthPanel'
import { type Prenda, type ColorPrenda, type TamanoLogo } from './Mockup'
import FotoPrenda from './FotoPrenda'

interface Diseno {
  id: string
  style: EstiloId
  pet_name: string | null
  detail: string | null
  render_url: string
}

type Acabado = 'impreso' | 'bordado'
type Corte = 'mujer' | 'hombre'
const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const

const PRENDAS: { id: Prenda; nombre: string }[] = [
  { id: 'camiseta', nombre: 'Camiseta' },
  { id: 'sudadera', nombre: 'Sudadera' },
  { id: 'tote', nombre: 'Tote bag' },
]
const COLORES: { id: ColorPrenda; nombre: string; hex: string }[] = [
  { id: 'crema', nombre: 'Crema', hex: '#EFE6D6' },
  { id: 'blanco', nombre: 'Blanco', hex: '#FFFFFF' },
  { id: 'negro', nombre: 'Negro', hex: '#24211F' },
]

/** Avisa si la foto es muy pequeña o muy oscura (antes de gastar un diseño). */
async function revisarFoto(file: File): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(file)
    if (Math.min(bmp.width, bmp.height) < 500) return 'La foto es pequeña: el diseño puede salir con menos detalle. Si tienes otra más grande, mejor.'
    const c = document.createElement('canvas'); c.width = 64; c.height = 64
    const ctx = c.getContext('2d')!; ctx.drawImage(bmp, 0, 0, 64, 64)
    const d = ctx.getImageData(0, 0, 64, 64).data
    let suma = 0
    for (let i = 0; i < d.length; i += 4) suma += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    if (suma / (d.length / 4) < 60) return 'La foto está bastante oscura. Con más luz el diseño se parece más a tu mascota.'
    return null
  } catch { return null }
}

/** Reduce la foto a 1536 px como máximo y la pasa a JPEG: sube más rápido y cuesta menos. */
async function prepararFoto(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file)
    const escala = Math.min(1, 1536 / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * escala)
    canvas.height = Math.round(bmp.height * escala)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob: Blob = await new Promise((ok, ko) => canvas.toBlob(b => (b ? ok(b) : ko()), 'image/jpeg', 0.9))
    return new File([blob], 'mascota.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}

/** Mensaje de plazo según la fecha (7 días puerta a puerta). */
function avisoPlazo(hoy = new Date()): string | null {
  const m = hoy.getMonth(), d = hoy.getDate()
  if (m === 11 && d <= 16) return `🎁 Pide antes del 16/12 y llega para Navidad`
  if (m === 11 && d <= 28) return `👑 Pide antes del 28/12 y llega para Reyes`
  return null
}

type PasoMovil = 1 | 2 | 3 | 4

function Chip({ activo, onClick, children, disabled }: { activo: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`px-4 py-2 lg:px-3 lg:py-1.5 rounded-full text-sm lg:text-[13px] border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
        activo ? 'border-brown bg-brown/10 text-ink font-medium' : 'border-sand/50 bg-white text-ink/80 hover:border-brown/60'}`}>
      {children}
    </button>
  )
}

function Paso({ n, titulo, children, refSeccion }: { n: number; titulo: string; children: React.ReactNode; refSeccion?: React.Ref<HTMLElement> }) {
  return (
    <section ref={refSeccion} className="mb-6 lg:mb-4 scroll-mt-24">
      <h3 className="text-sm font-semibold text-ink mb-3 lg:mb-2">{n} · {titulo}</h3>
      {children}
    </section>
  )
}

export default function Studio() {
  const sb = supabaseBrowser()
  const cart = useCart()
  const [session, setSession] = useState<Session | null>(null)
  const [cargandoSesion, setCargandoSesion] = useState(true)

  // Lo que pide el cliente
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const [estilo, setEstilo] = useState<EstiloId>('navidad')
  const [nombre, setNombre] = useState('')
  const [detalle, setDetalle] = useState('')
  const [encuadre, setEncuadre] = useState<Encuadre>('cabeza')
  const [avisoFoto, setAvisoFoto] = useState<string | null>(null)
  const pasoEstilo = useRef<HTMLElement>(null)
  const inputFoto = useRef<HTMLInputElement>(null)

  // Lo que obtiene
  const [disenos, setDisenos] = useState<Diseno[]>([])
  const [actual, setActual] = useState<Diseno | null>(null)
  const [restantes, setRestantes] = useState<number | null>(null)
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // La prenda
  const [prenda, setPrenda] = useState<Prenda>('sudadera')
  const [color, setColor] = useState<ColorPrenda>('crema')
  const [corte, setCorte] = useState<Corte>('mujer')
  const [talla, setTalla] = useState<(typeof TALLAS)[number] | null>(null)
  const tamano: TamanoLogo = 'pequeno' // solo logo pequeño (el grande quedaba mal)
  const [acabado, setAcabado] = useState<Acabado>('impreso')
  const [anadiendo, setAnadiendo] = useState(false)
  const [errorCarrito, setErrorCarrito] = useState<string | null>(null)
  // Fotos realistas ya creadas: "disenoId|clave" → url
  const [fotos, setFotos] = useState<Record<string, string>>({})
  const [creandoFoto, setCreandoFoto] = useState<string | null>(null)
  const [errorFoto, setErrorFoto] = useState<string | null>(null)
  const prendaRef = useRef<HTMLDivElement>(null)
  const tallaRef = useRef<HTMLDivElement>(null)
  const [faltaTalla, setFaltaTalla] = useState(false)
  const [panelCuenta, setPanelCuenta] = useState<null | 'entrar' | 'guardar' | 'regalo'>(null)
  // ¿Puede conseguir 2 diseños más dejando su email? (una vez por cuenta)
  const [regaloEmail, setRegaloEmail] = useState(false)
  const [errorRegalo, setErrorRegalo] = useState<string | null>(null)
  const emailDejado = useRef(false)
  const botonCarrito = useRef<HTMLButtonElement>(null)
  const resultadoRef = useRef<HTMLDivElement>(null)
  // Móvil: una pantalla por paso (1 foto · 2 estilo · 3 creando · 4 prenda). En ordenador se ve todo junto.
  const [paso, setPasoEstado] = useState<PasoMovil>(1)
  const inicioRef = useRef<HTMLDivElement>(null)
  const irAPaso = useCallback((n: PasoMovil, historial = true) => {
    setPasoEstado(n)
    if (typeof window === 'undefined' || !window.matchMedia('(max-width: 1023px)').matches) return
    // El gesto de "atrás" del móvil vuelve al paso anterior en vez de salir de la web
    if (historial && n !== 3) window.history.pushState({ crea: n }, '')
    setTimeout(() => {
      const top = (inicioRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 72
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    }, 30)
  }, [])
  useEffect(() => {
    const alVolver = (e: PopStateEvent) => {
      const n = (e.state?.crea ?? 1) as PasoMovil
      setPasoEstado(n === 3 ? 2 : n)
    }
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])
  /** En móvil solo se ve el bloque del paso actual; en ordenador, siempre. */
  const soloEn = (...n: PasoMovil[]) => (n.includes(paso) ? '' : 'max-lg:hidden')
  const plazo = avisoPlazo()
  // Ordenador: el visor central enseña la prenda o el diseño solo
  const [vista, setVista] = useState<'prenda' | 'diseno'>('prenda')

  // ── Sesión ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!sb) { setCargandoSesion(false); return }
    sb.auth.getSession().then(async ({ data }) => {
      if (data.session) { setSession(data.session); setCargandoSesion(false); return }
      // Sin cuenta: entramos como invitado para poder diseñar sin registrarse
      const { data: anon } = await sb.auth.signInAnonymously()
      setSession(anon.session ?? null)
      setCargandoSesion(false)
    })
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [sb])

  const cargarDisenos = useCallback(async () => {
    if (!session) return
    const res = await fetch('/api/designs', { headers: { Authorization: `Bearer ${session.access_token}` } })
    if (!res.ok) return
    const json = await res.json()
    setDisenos(json.designs)
    setRestantes(json.restantes)
    setRegaloEmail(!!json.regaloEmail)
    setActual(a => a ?? json.designs[0] ?? null)
    if (json.designs?.length) setPasoEstado(p => (p === 1 ? 4 : p))
  }, [session])

  useEffect(() => { cargarDisenos() }, [cargarDisenos])

  // ── Reglas de producción ────────────────────────────────────────────────────
  const estiloActual = ESTILOS_PUBLICOS.find(e => e.id === (actual?.style ?? estilo))
  const bordadoPosible = prenda !== 'tote' && !!estiloActual?.bordable
  useEffect(() => { if (!bordadoPosible && acabado === 'bordado') setAcabado('impreso') }, [bordadoPosible, acabado])
  const tintaClara = prenda !== 'tote' && color === 'negro' && (actual?.style === 'linea' || actual?.style === 'silueta')

  const precioCents = useMemo(() => {
    const p = WEAR_PRICES[prenda]
    return acabado === 'bordado' && p.priceBordado ? p.priceBordado : p.priceImpreso
  }, [prenda, acabado])
  const precioAntesCents = useMemo(() => {
    const p = WEAR_PRICES[prenda]
    return acabado === 'bordado' && p.compareAtBordado ? p.compareAtBordado : p.compareAtImpreso
  }, [prenda, acabado])

  // ── Acciones ────────────────────────────────────────────────────────────────
  const elegirFoto = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!file.type.startsWith('image/')) { setError('Sube una imagen (JPG o PNG).'); return }
    setAvisoFoto(await revisarFoto(file))
    const lista = await prepararFoto(file)
    setFoto(lista)
    setFotoPreview(URL.createObjectURL(lista))
    medir('foto_subida')
    irAPaso(2)
  }

  const generar = async () => {
    if (!session || !foto || generando) return
    setGenerando(true); setError(null)
    irAPaso(3, false)
    let ok = false
    try {
      const fd = new FormData()
      fd.append('foto', foto)
      fd.append('estilo', estilo)
      fd.append('nombre', nombre)
      fd.append('detalle', detalle)
      fd.append('encuadre', encuadre)
      const res = await fetch('/api/generate', { method: 'POST', body: fd, headers: { Authorization: `Bearer ${session.access_token}` } })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? 'Algo ha fallado. Prueba otra vez.'); setPasoEstado(2); return }
      const nuevo: Diseno = { id: json.id, style: json.estilo, pet_name: json.nombre || null, detail: json.detalle || null, render_url: json.renderUrl }
      setDisenos(d => [nuevo, ...d])
      setActual(nuevo)
      setRestantes(json.restantes)
      medir('diseno_creado', { estilo: json.estilo })
      ok = true
      setVista('prenda')
      irAPaso(4)
    } catch {
      setError('Se ha cortado la conexión. Prueba otra vez.')
    } finally {
      setGenerando(false)
      if (!ok) setPasoEstado(2)
    }
  }

  const claveFoto = actual
    ? `${actual.id}|${prenda === 'tote' ? `tote-${tamano}-${acabado}` : `${prenda}-${corte}-${color}-${tamano}-${acabado}`}`
    : null
  const fotoActual = claveFoto ? fotos[claveFoto] : undefined

  const crearFoto = useCallback(async () => {
    if (!session || !actual || !claveFoto || fotos[claveFoto] || creandoFoto) return
    setCreandoFoto(claveFoto); setErrorFoto(null)
    try {
      const res = await fetch('/api/mockup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ designId: actual.id, prenda, color, corte, tamano, acabado }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.url) { setErrorFoto(json.error ?? 'No se ha podido crear la foto.'); return }
      setFotos(f => ({ ...f, [claveFoto]: json.url }))
    } catch {
      setErrorFoto('Se ha cortado la conexión. Prueba otra vez.')
    } finally {
      setCreandoFoto(null)
    }
  }, [session, actual, claveFoto, fotos, creandoFoto, prenda, color, corte, tamano, acabado])

  const pedirRegalo = async () => {
    if (!session) return
    setErrorRegalo(null)
    try {
      const { data } = await (sb?.auth.getSession() ?? Promise.resolve({ data: { session } }))
      const token = data.session?.access_token ?? session.access_token
      const res = await fetch('/api/regalo-email', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setErrorRegalo(json.error ?? 'No se ha podido. Prueba otra vez.'); setPanelCuenta(null); return }
      setRestantes(json.restantes)
      setRegaloEmail(false)
      setTimeout(() => { setPanelCuenta(null); irAPaso(foto ? 2 : 1) }, 1200)
    } catch {
      setErrorRegalo('Se ha cortado la conexión. Prueba otra vez.'); setPanelCuenta(null)
    }
  }
  /** Sin diseños gratis, pero puede ganar 2 dejando su email */
  const ofrecerRegalo = () => setPanelCuenta('regalo')

  const anadirAlCarrito = async () => {
    if (!actual) return
    // Ya no pedimos el email antes del carrito: Shopify lo pide al pagar
    if (prenda !== 'tote' && !talla) {
      setErrorCarrito('Elige una talla.'); setFaltaTalla(true)
      tallaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setErrorCarrito(null); setAnadiendo(true)
    try {
      const variantId = await getWearVariantId(prenda, acabado, prenda === 'tote' ? null : corte, color, prenda === 'tote' ? null : talla)
      if (!variantId) { setErrorCarrito('Esa combinación no está disponible ahora mismo.'); return }
      const nombreEstilo = ESTILOS_PUBLICOS.find(e => e.id === actual.style)?.nombre ?? actual.style
      const attrs = [
        { key: 'Diseño', value: `${nombreEstilo}${actual.pet_name ? ` · ${actual.pet_name}` : ''}` },
        { key: 'Tamaño logo', value: tamano === 'pequeno' ? 'Pequeño (pecho)' : 'Grande (centrado)' },
        { key: 'Acabado', value: acabado === 'impreso' ? 'Impreso' : 'Bordado' },
        ...(prenda !== 'tote' ? [
          { key: 'Corte', value: corte === 'mujer' ? 'Mujer' : 'Hombre' },
          { key: 'Color', value: COLORES.find(c => c.id === color)!.nombre },
          { key: 'Talla', value: talla! },
        ] : []),
        ...(tintaClara ? [{ key: '_tinta', value: 'crema (prenda negra)' }] : []),
        // Los atributos con "_" no los ve el cliente en el checkout, pero salen en el pedido de Shopify
        { key: '_render', value: actual.render_url },
        { key: '_diseno_id', value: actual.id },
        // Nombre de la mascota suelto, para personalizar los emails de Shopify (confirmación, envío)
        ...(actual.pet_name ? [{ key: '_mascota', value: actual.pet_name }] : []),
        ...(actual.detail ? [{ key: '_detalle', value: actual.detail }] : []),
      ]
      if (fotoActual) attrs.push({ key: '_mockup', value: fotoActual })
      volarAlCarrito(prendaRef.current, fotoActual ?? actual.render_url)
      await cart.addItem(variantId, 1, attrs)
      medir('anadido_carrito', { prenda, acabado, estilo: actual.style })
    } catch {
      setErrorCarrito('No se ha podido añadir. Recarga la página y prueba otra vez.')
    } finally {
      setAnadiendo(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  if (cargandoSesion) return <div className="py-24 text-center text-ink/50 text-sm">Cargando…</div>
  if (!session) return <AuthPanel />
  const invitado = !!session.user.is_anonymous

  const sinRenders = restantes !== null && restantes <= 0
  const puedeRegalo = sinRenders && regaloEmail

  return (
    <>
    <div className="bg-white/70 border border-sand/30 rounded-3xl shadow-[0_4px_24px_rgba(44,24,16,0.06)] overflow-hidden lg:h-[calc(100dvh-6rem)] lg:min-h-[580px] lg:flex lg:flex-col">
      {panelCuenta && (
        <div className="fixed inset-0 z-[60] bg-ink/40 flex items-center justify-center p-4" onClick={() => setPanelCuenta(null)}>
          <div className="w-full max-w-md" onClick={e => e.stopPropagation()}>
            <AuthPanel
              modo={panelCuenta}
              onCerrar={() => setPanelCuenta(null)}
              onListo={() => {
                emailDejado.current = true
                medir('email_dejado')
                if (panelCuenta === 'regalo') { pedirRegalo(); return }
                setTimeout(() => { setPanelCuenta(null); botonCarrito.current?.click() }, 900)
              }}
            />
          </div>
        </div>
      )}
      <div ref={inicioRef} className="flex items-center justify-between px-6 py-4 lg:py-3 bg-cream/80 border-b border-sand/25">
        <p className="font-serif text-lg text-ink max-lg:hidden">Crea tu diseño</p>
        {plazo && <p className="max-lg:hidden text-xs font-semibold text-[#2F6B4F]">{plazo}</p>}
        <div className="flex gap-1.5 lg:hidden" aria-label={`Paso ${paso} de 4`}>
          {[1, 2, 3, 4].map(n => <span key={n} className={`h-1.5 w-7 rounded-full ${n <= paso ? 'bg-brown' : 'bg-sand/50'}`} />)}
        </div>
        <div className="flex items-center gap-4 text-xs text-ink/70">
          {restantes !== null && <span>Te quedan <strong>{restantes}</strong> diseños gratis</span>}
          {invitado
            ? <button onClick={() => setPanelCuenta('entrar')} className="underline hover:text-ink">Ya tengo cuenta</button>
            : <button onClick={() => sb?.auth.signOut()} className="underline hover:text-ink">Salir</button>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)_minmax(280px,330px)] lg:flex-1 lg:min-h-0 gap-0">
        {/* ── Lo que pide ───────────────────────────── */}
        <div className={`p-6 lg:p-5 lg:border-r border-sand/25 lg:overflow-y-auto ${soloEn(1, 2)}`}>
          {/* Móvil, paso 1: primero el producto, luego la foto */}
          <div className={`lg:hidden mb-6 ${paso === 1 ? '' : 'hidden'}`}>
            <h2 className="font-serif text-3xl text-ink leading-tight mb-3">Tu mascota en tu sudadera</h2>
            <div className="relative rounded-2xl overflow-hidden border border-sand/40 bg-white aspect-[4/3]">
              <FotoPrenda prenda="sudadera" color="crema" corte="mujer" tamano="pequeno" renderUrl="/images/estilos/navidad.webp" className="w-full h-full" />
            </div>
            <p className="mt-3 text-ink">
              <span className="font-serif text-2xl">{formatCents(WEAR_PRICES.sudadera.priceImpreso)}</span>
              <span className="text-sm text-ink/50 line-through ml-2">{formatCents(WEAR_PRICES.sudadera.compareAtImpreso)}</span>
              <span className="text-xs text-ink/60 ml-2">Oferta de Navidad</span>
            </p>
            {plazo && <p className="mt-2 inline-block rounded-full bg-[#2F6B4F] text-cream text-xs font-semibold px-3 py-1.5">{plazo}</p>}
          </div>
          <div className={soloEn(1)}>
          <Paso n={1} titulo="Tu foto">
            <button type="button" onClick={() => inputFoto.current?.click()}
              className="w-full flex items-center gap-4 border border-dashed border-sand rounded-2xl p-4 lg:p-3 hover:border-brown transition-colors text-left">
              {fotoPreview
                ? <img src={fotoPreview} alt="Tu mascota" className="w-20 h-20 lg:w-14 lg:h-14 rounded-xl object-cover" />
                : <span className="w-20 h-20 lg:w-14 lg:h-14 rounded-xl bg-cream flex items-center justify-center text-2xl" aria-hidden="true">🐾</span>}
              <span className="text-sm text-ink/80">
                {foto ? 'Cambiar foto' : 'Sube una foto de tu mascota'}
                <span className="block text-xs text-ink/50 mt-1">Mejor de frente, con buena luz y la cara bien visible.</span>
              </span>
            </button>
            {avisoFoto && <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 mt-2">{avisoFoto}</p>}
            <input ref={inputFoto} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={e => elegirFoto(e.target.files?.[0])} />
          </Paso>
          </div>

          <div className={soloEn(2)}>
          {paso === 2 && (
            <button type="button" onClick={() => irAPaso(1)} className="lg:hidden flex items-center gap-3 mb-4 text-xs text-brown">
              {fotoPreview && <img src={fotoPreview} alt="" className="w-10 h-10 rounded-lg object-cover" />}
              ‹ Cambiar foto
            </button>
          )}

          <Paso n={2} titulo="Estilo" refSeccion={pasoEstilo}>
            <div className="flex overflow-x-auto snap-x gap-2 -mx-6 px-6 pb-1 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-5 lg:gap-1.5 sm:overflow-visible">
              {ESTILOS_PUBLICOS.map(e => (
                <button key={e.id} type="button" onClick={() => setEstilo(e.id)} aria-pressed={estilo === e.id}
                  className={`w-28 shrink-0 snap-start sm:w-auto text-left rounded-xl border p-1.5 transition-colors ${estilo === e.id ? 'border-brown bg-brown/10' : 'border-sand/50 bg-white hover:border-brown/60'}`}>
                  <span className="block aspect-square rounded-lg overflow-hidden">
                    <img src={e.muestra} alt={`Ejemplo ${e.nombre}`} loading="lazy" className="w-full h-full object-contain" />
                  </span>
                  <span className={`block text-xs mt-1.5 px-0.5 ${estilo === e.id ? 'font-semibold text-ink' : 'text-ink/80'}`}>{e.nombre}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-ink/50 mt-2 lg:hidden">{ESTILOS_PUBLICOS.find(e => e.id === estilo)?.descripcion}</p>
            <div className="flex flex-wrap gap-2 mt-3 lg:mt-2">
              {ENCUADRES.map(f => (
                <Chip key={f.id} activo={encuadre === f.id} onClick={() => setEncuadre(f.id)}>{f.nombre}</Chip>
              ))}
            </div>
          </Paso>

          <Paso n={3} titulo="Nombre y detalle (opcional)">
            <div className="lg:grid lg:grid-cols-[2fr_3fr] lg:gap-2">
            <input value={nombre} maxLength={NOMBRE_MAX} onChange={e => setNombre(e.target.value)} placeholder="Nombre de tu mascota"
              className="w-full rounded-xl border border-sand/50 bg-white px-4 py-2.5 text-sm mb-2 lg:mb-0 focus:outline-none focus:border-brown" />
            <div className="relative">
              <input value={detalle} maxLength={DETALLE_MAX} onChange={e => setDetalle(e.target.value)} placeholder="Ej.: con pañuelo rojo"
                className="w-full rounded-xl border border-sand/50 bg-white px-4 py-2.5 pr-14 text-sm focus:outline-none focus:border-brown" />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] text-ink/40">{detalle.length}/{DETALLE_MAX}</span>
            </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2 lg:hidden">
              {SUGERENCIAS.map(t => {
                const puesta = detalle.includes(t)
                return (
                  <button key={t} type="button"
                    onClick={() => setDetalle(d => puesta
                      ? d.replace(t, '').replace(/\s*,\s*,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '')
                      : (d ? `${d}, ${t}` : t).slice(0, DETALLE_MAX))}
                    className={`px-3 py-1 rounded-full text-xs border transition-colors ${puesta ? 'border-brown bg-brown/10 text-ink' : 'border-sand/50 bg-white text-ink/70 hover:border-brown/60'}`}>
                    {puesta ? '✓ ' : '+ '}{t}
                  </button>
                )
              })}
            </div>
          </Paso>

          {puedeRegalo ? (
            <button type="button" onClick={ofrecerRegalo}
              className="max-lg:hidden w-full rounded-full bg-[#2F6B4F] text-cream py-3.5 text-sm font-semibold hover:opacity-90 transition-opacity">
              🎁 Consigue 2 diseños más gratis
            </button>
          ) : (
            <button onClick={generar} disabled={!foto || generando || sinRenders}
            className="max-lg:hidden w-full rounded-full bg-brown text-cream py-3.5 text-sm font-medium hover:bg-[#6F4A2F] transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {generando ? 'Creando tu diseño…' : sinRenders ? 'Has usado tus diseños gratis' : 'Generar mi diseño'}
          </button>
          )}
          <p className="max-lg:hidden text-xs text-ink/50 text-center mt-2">
            {generando ? 'Suele tardar menos de un minuto. No cierres la página.' : 'Tarda menos de un minuto'}
          </p>
          {error && <p className="text-sm text-red-700 mt-3 text-center">{error}</p>}
          {errorRegalo && <p className="text-sm text-red-700 mt-3 text-center">{errorRegalo}</p>}
          </div>
        </div>

        {/* Móvil, paso 3: esperando al diseño */}
        {paso === 3 && (
          <div className="lg:hidden p-6 text-center">
            <div className="relative mx-auto w-full max-w-xs aspect-square rounded-2xl overflow-hidden border border-sand/40">
              {fotoPreview && <img src={fotoPreview} alt="Tu mascota" className="w-full h-full object-cover animate-pulse" />}
            </div>
            <p className="mt-4 font-serif text-xl text-ink">Dibujando a {nombre.trim() || 'tu mascota'}…</p>
            <p className="mt-1 text-xs text-ink/50">Suele tardar menos de un minuto. No cierres la página.</p>
          </div>
        )}

        {/* ── Lo que obtiene ────────────────────────── */}
        <div ref={resultadoRef} className={`p-6 bg-cream/30 scroll-mt-20 lg:contents ${soloEn(4)}`}>
          {puedeRegalo ? (
            <button type="button" onClick={ofrecerRegalo}
              className="lg:hidden mb-3 w-full rounded-full bg-[#2F6B4F] text-cream py-2.5 text-sm font-semibold">🎁 Consigue 2 diseños más gratis</button>
          ) : foto && !sinRenders && (
            <button type="button" onClick={() => irAPaso(2)} className="lg:hidden mb-3 text-xs text-brown">‹ Probar otro estilo</button>
          )}
          {errorRegalo && <p className="lg:hidden text-sm text-red-700 mb-3">{errorRegalo}</p>}
          <div className="grid sm:grid-cols-2 gap-4 mb-6 lg:col-start-2 lg:row-start-1 lg:mb-0 lg:p-5 lg:bg-cream/30 lg:flex lg:flex-col lg:gap-3 lg:min-h-0">
            <div className="max-lg:hidden flex items-center gap-2">
              {([['prenda', 'En la prenda'], ['diseno', 'Solo el diseño']] as const).map(([v, txt]) => (
                <button key={v} type="button" onClick={() => setVista(v)}
                  className={`px-4 py-1.5 rounded-full text-xs border transition-colors ${vista === v ? 'bg-ink text-cream border-ink' : 'border-sand/60 text-ink/70 hover:border-brown'}`}>{txt}</button>
              ))}
              {actual && (
                <span className="ml-auto text-xs text-ink/60 truncate">
                  {ESTILOS_PUBLICOS.find(e => e.id === actual.style)?.nombre}{actual.pet_name && ` · ${actual.pet_name}`}
                </span>
              )}
            </div>
            <figure className={`max-sm:hidden lg:flex-1 lg:min-h-0 lg:flex-col ${vista === 'diseno' ? 'lg:flex' : 'lg:hidden'}`}>
              <p className="text-sm font-semibold text-ink mb-3 lg:hidden">Tu diseño</p>
              <div className="aspect-square lg:flex-1 lg:min-h-0 lg:w-auto lg:max-w-full lg:mx-auto rounded-2xl border border-sand/40 flex items-center justify-center overflow-hidden"
                style={{ backgroundImage: 'repeating-conic-gradient(#F5EFE6 0% 25%, #FFFFFF 0% 50%)', backgroundSize: '24px 24px' }}>
                {generando
                  ? <span className="text-sm text-ink/50 animate-pulse">Dibujando…</span>
                  : actual
                    ? <img src={actual.render_url} alt="Tu diseño" className="w-full h-full object-contain" />
                    : <span className="text-sm text-ink/40 px-6 text-center">Aquí aparecerá tu diseño</span>}
              </div>
              {actual && (
                <figcaption className="text-xs text-ink/60 mt-2 text-center lg:hidden">
                  {ESTILOS_PUBLICOS.find(e => e.id === actual.style)?.nombre}
                  {actual.pet_name && ` · ${actual.pet_name}`}
                  {actual.detail && ` · ${actual.detail}`}
                </figcaption>
              )}
              {actual && foto && !generando && !sinRenders && (
                <button type="button" onClick={() => pasoEstilo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="mt-2 w-full rounded-full border border-brown text-brown py-2 text-xs font-medium hover:bg-brown hover:text-cream transition-colors">
                  Probar otro estilo con la misma foto
                </button>
              )}
            </figure>
            <figure className={`lg:flex-1 lg:min-h-0 lg:flex-col ${vista === 'prenda' ? 'lg:flex' : 'lg:hidden'}`}>
              <p className="text-sm font-semibold text-ink mb-3 lg:hidden">En la prenda</p>
              <div ref={prendaRef} className="relative aspect-square lg:flex-1 lg:min-h-0 lg:w-auto lg:max-w-full lg:mx-auto rounded-2xl border border-sand/40 bg-white flex items-center justify-center overflow-hidden">
                {fotoActual
                  ? <a href={fotoActual} target="_blank" rel="noopener noreferrer" className="w-full h-full">
                      <img src={fotoActual} alt="Tu diseño en la prenda" className="w-full h-full object-cover" />
                    </a>
                  : <FotoPrenda prenda={prenda} color={color} corte={corte} tamano={tamano}
                      renderUrl={actual?.render_url ?? null} tintaClara={tintaClara} className="w-full h-full" />}
                {generando && (
                  <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                    <span className="text-sm text-ink/70 animate-pulse px-6 text-center">Dibujando a {nombre.trim() || 'tu mascota'}…</span>
                  </div>
                )}
                {claveFoto && creandoFoto === claveFoto && (
                  <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                    <span className="text-sm text-ink/70 animate-pulse px-6 text-center">Poniéndolo en la prenda real…</span>
                  </div>
                )}
              </div>
              {actual && !fotoActual && creandoFoto !== claveFoto && (
                <button type="button" onClick={crearFoto} disabled={!!creandoFoto}
                  className="mt-2 w-full rounded-full border border-brown text-brown py-2 text-xs font-medium hover:bg-brown hover:text-cream transition-colors disabled:opacity-50">
                  Ver en foto realista (IA)
                </button>
              )}
              {errorFoto && <p className="text-xs text-red-700 mt-1 text-center">{errorFoto}</p>}
              <figcaption className="text-xs text-ink/60 mt-2 text-center lg:hidden">
                {PRENDAS.find(p => p.id === prenda)?.nombre}{prenda !== 'tote' && ` ${COLORES.find(c => c.id === color)?.nombre.toLowerCase()}`}
              </figcaption>
            </figure>
            {disenos.length > 1 && (
              <div className="max-lg:hidden flex gap-2 overflow-x-auto shrink-0">
                {disenos.map(d => (
                  <button key={d.id} type="button" onClick={() => setActual(d)} title={ESTILOS_PUBLICOS.find(e => e.id === d.style)?.nombre}
                    className={`shrink-0 rounded-xl border p-1 ${actual?.id === d.id ? 'border-brown bg-brown/10' : 'border-sand/40 bg-white'}`}>
                    <img src={d.render_url} alt="" className="w-11 h-11 object-contain rounded-lg bg-cream" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <fieldset disabled={!actual} className="disabled:opacity-50 space-y-4 lg:col-start-3 lg:row-start-1 lg:p-5 lg:border-l border-sand/25 lg:overflow-y-auto lg:flex lg:flex-col lg:space-y-0 lg:gap-3 lg:min-h-0">
            <div>
              <p className="text-sm font-semibold text-ink mb-2">Prenda</p>
              <div className="flex flex-wrap gap-2">
                {PRENDAS.map(p => <Chip key={p.id} activo={prenda === p.id} onClick={() => setPrenda(p.id)}>{p.nombre}</Chip>)}
              </div>
            </div>

            {prenda !== 'tote' && (
              <>
                <div>
                  <p className="text-sm font-semibold text-ink mb-2">Color</p>
                  <div className="flex flex-wrap gap-4">
                    {COLORES.map(c => (
                      <button key={c.id} type="button" onClick={() => setColor(c.id)} className="flex items-center gap-2 text-sm text-ink/80">
                        <span className={`w-6 h-6 rounded-full border ${color === c.id ? 'ring-2 ring-brown ring-offset-2' : 'border-sand'}`} style={{ background: c.hex }} />
                        {c.nombre}
                      </button>
                    ))}
                  </div>
                  {tintaClara && <p className="text-xs text-ink/50 mt-2">En prenda negra, el diseño se imprime en color crema.</p>}
                </div>
                <div className="flex flex-wrap gap-6">
                  <div>
                    <p className="text-sm font-semibold text-ink mb-2">Corte</p>
                    <div className="flex gap-2">
                      <Chip activo={corte === 'mujer'} onClick={() => setCorte('mujer')}>Mujer</Chip>
                      <Chip activo={corte === 'hombre'} onClick={() => setCorte('hombre')}>Hombre</Chip>
                    </div>
                  </div>
                  <div ref={tallaRef} className={faltaTalla ? 'rounded-xl ring-2 ring-red-300 p-2 -m-2' : ''}>
                    <p className={`text-sm font-semibold mb-2 ${faltaTalla ? 'text-red-700' : 'text-ink'}`}>Talla{faltaTalla && ' · elige una'}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {TALLAS.map(t => <Chip key={t} activo={talla === t} onClick={() => { setTalla(t); setFaltaTalla(false); setErrorCarrito(null) }}>{t}</Chip>)}
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap gap-6">
              {prenda !== 'tote' && (
                <div>
                  <p className="text-sm font-semibold text-ink mb-2">Acabado</p>
                  <div className="flex gap-2">
                    <Chip activo={acabado === 'impreso'} onClick={() => setAcabado('impreso')}>Impreso</Chip>
                    <Chip activo={acabado === 'bordado'} onClick={() => setAcabado('bordado')} disabled={!bordadoPosible}>Bordado</Chip>
                  </div>
                </div>
              )}
            </div>
            {acabado === 'bordado' && <p className="text-xs text-ink/50">El bordado se hace en tamaño pequeño y adaptamos el diseño a hilo.</p>}
            {!bordadoPosible && prenda !== 'tote' && <p className="text-xs text-ink/50">Este estilo solo se puede imprimir.</p>}

            <div className="max-lg:hidden lg:mt-auto flex flex-col gap-2.5 pt-3 border-t border-sand/30">
              <p className="text-ink">
                <span className="font-serif text-2xl">{formatCents(precioCents)}</span>
                {precioAntesCents > precioCents && <span className="text-sm text-ink/50 line-through ml-2">{formatCents(precioAntesCents)}</span>}
                <span className="block text-xs text-ink/50 mt-0.5">Pago seguro</span>
              </p>
              <button ref={botonCarrito} onClick={anadirAlCarrito} disabled={!actual || anadiendo || cart.isLoading}
                className="w-full rounded-full bg-brown text-cream px-6 py-3.5 text-sm font-semibold hover:bg-[#6F4A2F] transition-colors disabled:opacity-50">
                {anadiendo ? 'Añadiendo…' : !actual ? 'Crea tu diseño primero' : 'Lo quiero'}
              </button>
            </div>
            {errorCarrito && <p className="text-sm text-red-700 lg:text-right">{errorCarrito}</p>}
          </fieldset>
        </div>
      </div>

      {/* ── Barra fija del móvil: siempre hay un siguiente paso a la vista ── */}
      <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden bg-ink/95 backdrop-blur border-t border-ink px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          {paso === 4 && actual ? (
            <>
              <p className="text-cream leading-tight">
                <span className="font-serif text-2xl">{formatCents(precioCents)}</span>
                <span className="block text-[11px] text-cream/60">
                  {PRENDAS.find(p => p.id === prenda)?.nombre}{prenda !== 'tote' && (talla ? ` · ${talla}` : ' · elige talla')}
                </span>
              </p>
              <button type="button" onClick={anadirAlCarrito} disabled={anadiendo || cart.isLoading}
                className="rounded-full bg-brown text-cream px-7 py-3 text-sm font-semibold disabled:opacity-60">
                {anadiendo ? 'Añadiendo…' : 'Lo quiero'}
              </button>
            </>
          ) : paso === 3 || generando ? (
            <>
              <p className="text-cream/80 text-sm animate-pulse">Dibujando a {nombre.trim() || 'tu mascota'}…</p>
              <button type="button" disabled className="rounded-full bg-brown text-cream px-6 py-3 text-sm font-semibold opacity-70">Creando…</button>
            </>
          ) : paso === 2 && foto ? (
            <>
              <p className="text-cream text-sm font-medium leading-tight">{ESTILOS_PUBLICOS.find(e => e.id === estilo)?.nombre}
                <span className="block text-[11px] text-cream/60 font-normal">{restantes !== null ? `Te quedan ${restantes} gratis` : 'Menos de un minuto'}</span></p>
              {puedeRegalo
                ? <button type="button" onClick={ofrecerRegalo} className="rounded-full bg-[#2F6B4F] text-cream px-5 py-3 text-sm font-semibold">🎁 2 diseños más gratis</button>
                : sinRenders && actual
                ? <button type="button" onClick={() => irAPaso(4)} className="rounded-full bg-brown text-cream px-6 py-3 text-sm font-semibold">Elige tu favorito</button>
                : <button type="button" onClick={generar} disabled={sinRenders}
                    className="rounded-full bg-brown text-cream px-6 py-3 text-sm font-semibold disabled:opacity-60">
                    {sinRenders ? 'Sin diseños gratis' : 'Crear mi diseño'}
                  </button>}
            </>
          ) : (
            <>
              <p className="text-cream text-sm font-medium leading-tight">Gratis<span className="block text-[11px] text-cream/60 font-normal">Pruébalo antes de pagar</span></p>
              <button type="button" onClick={() => inputFoto.current?.click()}
                className="rounded-full bg-brown text-cream px-6 py-3 text-sm font-semibold">
                📷 Sube su foto
              </button>
            </>
          )}
        </div>
      </div>

      {disenos.length > 0 && (
        <div className={`px-6 py-5 border-t border-sand/25 lg:hidden ${soloEn(4)}`}>
          <p className="text-sm font-semibold text-ink mb-3">Mis diseños <span className="font-normal text-ink/50 text-xs">· cada uno guarda lo que pediste</span></p>
          <div className="flex gap-4 overflow-x-auto pb-1">
            {disenos.map(d => (
              <button key={d.id} onClick={() => setActual(d)}
                className={`flex items-center gap-3 shrink-0 rounded-2xl border p-2 pr-4 text-left ${actual?.id === d.id ? 'border-brown bg-brown/5' : 'border-sand/40 bg-white'}`}>
                <img src={d.render_url} alt="" className="w-12 h-12 object-contain rounded-lg bg-cream" />
                <span className="text-xs text-ink/70 max-w-[160px]">
                  <strong className="block text-ink">{ESTILOS_PUBLICOS.find(e => e.id === d.style)?.nombre}</strong>
                  {[d.pet_name, d.detail].filter(Boolean).join(' · ') || 'Sin detalle'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
    {/* Hueco para que la barra fija del móvil no tape el final de la página */}
    <div className="h-20 lg:hidden" aria-hidden="true" />
    </>
  )
}
