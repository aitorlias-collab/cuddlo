'use client'

// Google se muestra cuando el proveedor esté activado en Supabase (NEXT_PUBLIC_GOOGLE_AUTH=1)
const GOOGLE_ACTIVO = process.env.NEXT_PUBLIC_GOOGLE_AUTH === '1'

import { useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase-browser'

type Props = {
  /** entrar: login normal. guardar: el usuario anónimo deja su email para quedarse con sus diseños */
  modo?: 'entrar' | 'guardar' | 'regalo'
  /** En modo guardar, se llama cuando el email queda registrado (sin esperar a que confirme) */
  onListo?: (opciones: { recordar: boolean }) => void
  onCerrar?: () => void
}

export default function AuthPanel({ modo = 'entrar', onListo, onCerrar }: Props) {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'enviado' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  // Permiso para un único recordatorio si no termina el pedido (sin marcar por defecto)
  const [recordar, setRecordar] = useState(false)
  const sb = supabaseBrowser()

  if (!sb) {
    return <p className="text-sm text-ink/60">El registro aún no está configurado.</p>
  }

  const volverA = typeof window !== 'undefined' ? `${window.location.origin}/crea` : undefined

  const conGoogle = async () => {
    setError(null)
    const { error } = modo !== 'entrar'
      ? await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: volverA } })
      : await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: volverA } })
    if (error) setError('No se ha podido abrir Google. Prueba con tu email.')
  }

  const conEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setEstado('enviando'); setError(null)
    if (modo === 'guardar' || modo === 'regalo') {
      // Convierte la cuenta anónima en una con email: los diseños se quedan. El email de confirmación llega aparte.
      const { error } = await sb.auth.updateUser({ email: email.trim() }, { emailRedirectTo: volverA })
      if (error && !/already|registered|exists/i.test(error.message)) {
        setEstado('error'); setError('Revisa el email, parece que no es válido.'); return
      }
      setEstado('enviado')
      onListo?.({ recordar })
      return
    }
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: volverA } })
    if (error) { setEstado('error'); setError('No hemos podido enviar el enlace. Revisa el email.') }
    else setEstado('enviado')
  }

  return (
    <div className="relative bg-white border border-sand/30 rounded-3xl p-8 max-w-md mx-auto text-center shadow-[0_4px_24px_rgba(44,24,16,0.10)]">
      {onCerrar && (
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute top-3 right-4 text-ink/40 hover:text-ink text-xl leading-none">×</button>
      )}
      <h2 className="font-serif text-2xl text-ink mb-2">{modo === 'regalo' ? '🎁 2 diseños más, gratis' : modo === 'guardar' ? 'Guarda tu diseño' : 'Entra en tu cuenta'}</h2>
      <p className="text-sm text-ink/60 mb-6">
        {modo === 'regalo'
          ? 'Déjanos tu email y te regalamos 2 diseños más. También guardamos los que ya has hecho.'
          : modo === 'guardar'
          ? 'Déjanos tu email para guardar tus diseños y avisarte de tu pedido. Seguimos al carrito enseguida.'
          : 'Te enviamos un enlace para entrar y ver tus diseños guardados.'}
      </p>

      {GOOGLE_ACTIVO && modo !== 'regalo' && (<>
      <button onClick={conGoogle}
        className="w-full flex items-center justify-center gap-3 border border-sand/50 bg-white rounded-full py-3 text-sm font-medium text-ink hover:border-brown transition-colors">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Continuar con Google
      </button>

      <div className="flex items-center gap-3 my-5 text-xs text-ink/40">
        <span className="flex-1 h-px bg-sand/40" /> o con tu email <span className="flex-1 h-px bg-sand/40" />
      </div>
      </>)}

      {estado === 'enviado' ? (
        <p className="text-sm text-ink bg-lavender rounded-2xl p-4">
          {modo === 'regalo'
            ? <>¡Hecho! Ya tienes 2 diseños más.</>
            : modo === 'guardar'
            ? <>Listo. Te hemos enviado un email a <strong>{email}</strong> para confirmar tu cuenta cuando quieras.</>
            : <>Te hemos enviado un enlace a <strong>{email}</strong>. Ábrelo desde este dispositivo para entrar.</>}
        </p>
      ) : (
        <form onSubmit={conEmail} className="flex flex-col gap-3">
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com"
            className="w-full rounded-full border border-sand/50 bg-white px-5 py-3 text-sm text-ink focus:outline-none focus:border-brown" />
          {modo === 'regalo' && (
            <label className="flex items-start gap-2 text-left text-xs text-ink/70 px-2 cursor-pointer">
              <input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brown" />
              <span>Recuérdame mi diseño por email si no termino el pedido (un solo email).</span>
            </label>
          )}
          <button type="submit" disabled={estado === 'enviando'}
            className="w-full rounded-full bg-brown text-cream py-3 text-sm font-medium hover:bg-[#6F4A2F] transition-colors disabled:opacity-60">
            {estado === 'enviando' ? 'Enviando…' : modo === 'regalo' ? 'Quiero 2 diseños más' : modo === 'guardar' ? 'Guardar y seguir al carrito' : 'Recibir enlace de acceso'}
          </button>
        </form>
      )}
      {error && <p className="text-xs text-red-700 mt-3">{error}</p>}
      <p className="text-[11px] text-ink/40 mt-5">
        Al continuar aceptas los <a href="/legal/terminos" className="underline">términos</a> y la{' '}
        <a href="/legal/privacidad" className="underline">política de privacidad</a>.
      </p>
    </div>
  )
}
