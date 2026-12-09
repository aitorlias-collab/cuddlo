'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLanguage } from '@/hooks/useLanguage'

// Nuestro aviso de cookies es el único que ve el cliente. El consentimiento real lo
// guarda Cloudflare Zaraz (cookie zaraz-consent), que es quien decide si carga el píxel
// de Meta. El modal propio de Zaraz está desactivado en su panel: aquí solo le pasamos
// la elección con su API (zaraz.consent).
const STORAGE_KEY = 'cuddlo_cookies'

type ZarazConsent = {
  APIReady?: boolean
  modal: boolean
  getAll: () => Record<string, boolean>
  setAll: (valor: boolean) => void
  sendQueuedEvents: () => void
}

function consentZaraz(): ZarazConsent | undefined {
  return (window as unknown as { zaraz?: { consent?: ZarazConsent } }).zaraz?.consent
}

function cuandoZarazListo(fn: (c: ZarazConsent) => void) {
  const c = consentZaraz()
  if (c?.APIReady) return fn(c)
  const listo = () => {
    const c2 = consentZaraz()
    if (c2) fn(c2)
  }
  document.addEventListener('zarazConsentAPIReady', listo, { once: true })
  return () => document.removeEventListener('zarazConsentAPIReady', listo)
}

function tieneCookieZaraz() {
  // Zaraz guarda la elección en la cookie zaraz-consent (cf_consent en versiones antiguas).
  return document.cookie
    .split('; ')
    .some((c) => c.startsWith('zaraz-consent=') || c.startsWith('cf_consent='))
}

function pasarAZaraz(acepta: boolean) {
  cuandoZarazListo((c) => {
    try {
      c.setAll(acepta)
      if (acepta) c.sendQueuedEvents()
    } catch {
      // nunca romper la web por la medición
    }
    try {
      // Ojo: Zaraz lanza un error si se cierra su modal cuando no está abierto.
      if (c.modal) c.modal = false
    } catch {}
  })
}

const TEXTOS = {
  es: {
    texto:
      'Usamos cookies propias y de Meta para medir nuestros anuncios y mostrarte publicidad relevante. Puedes aceptarlas o quedarte solo con las esenciales.',
    politica: 'Política de cookies',
    href: '/legal/cookies',
    aceptar: 'Aceptar',
    rechazar: 'Solo esenciales',
    aria: 'Aviso de cookies',
  },
  en: {
    texto:
      'We use our own and Meta cookies to measure our ads and show you relevant advertising. You can accept them or keep only the essential ones.',
    politica: 'Cookie policy',
    href: '/en/legal/cookies',
    aceptar: 'Accept',
    rechazar: 'Essential only',
    aria: 'Cookie notice',
  },
} as const

export default function CookieBanner() {
  const [show, setShow] = useState(false)
  const { lang } = useLanguage()
  const t = TEXTOS[lang] ?? TEXTOS.es

  useEffect(() => {
    const guardado = localStorage.getItem(STORAGE_KEY)
    if (guardado) {
      // Quien eligió en nuestro aviso antes de conectarlo con Zaraz: pasarle su elección.
      if (!tieneCookieZaraz()) {
        try {
          pasarAZaraz(Boolean(JSON.parse(guardado).analytics))
        } catch {}
      }
      return
    }
    if (tieneCookieZaraz()) {
      // Ya eligió en el modal antiguo de Zaraz: respetarlo y no volver a preguntar.
      return cuandoZarazListo((c) => {
        const acepta = Object.values(c.getAll()).some(Boolean)
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ analytics: acepta, essential: true }))
      })
    }
    const timer = setTimeout(() => setShow(true), 1500)
    return () => clearTimeout(timer)
  }, [])

  const save = (acepta: boolean) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ analytics: acepta, essential: true }))
    pasarAZaraz(acepta)
    setShow(false)
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 28 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          role="region"
          aria-label={t.aria}
          className="fixed bottom-6 left-4 right-4
                     md:left-6 md:right-auto md:w-full md:max-w-[480px]
                     z-[9998] bg-ink rounded-2xl
                     shadow-[0_8px_48px_rgba(44,24,16,0.45),0_2px_12px_rgba(44,24,16,0.25)]
                     p-6 flex flex-col gap-5"
        >
          <p className="text-sm text-cream/75 leading-relaxed">
            {t.texto}{' '}
            <a
              href={t.href}
              className="text-sand hover:underline underline-offset-2 transition-colors duration-200"
            >
              {t.politica}
            </a>
          </p>

          <div className="flex gap-3">
            <button
              onClick={() => save(true)}
              className="flex-1 bg-sand text-ink py-2.5 rounded-full text-sm font-medium
                         hover:bg-[#B8976F] transition-colors duration-200"
            >
              {t.aceptar}
            </button>
            <button
              onClick={() => save(false)}
              className="flex-1 border border-cream/25 text-cream py-2.5 rounded-full text-sm font-medium
                         hover:bg-cream/10 transition-colors duration-200"
            >
              {t.rechazar}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
