import type { SupabaseClient, User } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { ESTILOS_PUBLICOS } from '@/lib/estilos-publicos'

// Recordatorio único "tu diseño te espera", 24 h después de que el cliente lo pida
// marcando la casilla al dejar su email. No es publicidad general: solo este aviso.
// Se programa en Resend (scheduledAt) en el momento del permiso, así no hace falta un cron.

const HORAS = 24
const WEB = 'https://cuddlo.pet'

/** Aviso de plazo según el día en que llegará el email (7 días puerta a puerta). */
function plazoPara(fecha: Date): string | null {
  const [m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', month: 'numeric', day: 'numeric' })
    .formatToParts(fecha).filter(p => p.type !== 'literal').map(p => Number(p.value))
  if (m === 12 && d <= 16) return 'Si lo pides antes del 16/12, llega para Navidad.'
  if (m === 12 && d <= 28) return 'Si lo pides antes del 28/12, llega para Reyes.'
  return null
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export function htmlRecordatorio({ mascota, estilo, renderUrl, plazo }: { mascota: string | null; estilo: string; renderUrl: string; plazo: string | null }) {
  const quien = mascota ? esc(mascota) : 'tu mascota'
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>El diseño de ${quien} te espera</title></head>
<body style="margin:0;padding:0;background:#F5EFE6;font-family:'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F5EFE6;padding:32px 16px;"><tr><td align="center">
<table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(44,24,16,0.10);">
<tr><td style="background:#2C1810;padding:28px 32px;text-align:center;">
<p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;color:#F5EFE6;">Cuddlo</p></td></tr>
<tr><td style="padding:32px 32px 0;">
<p style="margin:0;font-size:22px;font-weight:700;color:#2C1810;font-family:Georgia,'Times New Roman',serif;line-height:1.3;">El diseño de ${quien} te espera</p>
<p style="margin:14px 0 0;font-size:15px;color:#4A3728;line-height:1.7;">Ayer creaste este diseño en Cuddlo y se quedó sin pedir. Lo tienes guardado: puedes ponerlo en una sudadera, camiseta o tote bag cuando quieras.</p>
</td></tr>
<tr><td style="padding:24px 32px 0;text-align:center;">
<img src="${esc(renderUrl)}" alt="Diseño de ${quien}" width="320" style="display:block;margin:0 auto;width:100%;max-width:320px;height:auto;border-radius:12px;border:0;background:#FBF8F3;" />
<p style="margin:10px 0 0;font-size:12px;color:#A0826A;">Estilo ${esc(estilo)}</p>
</td></tr>
${plazo ? `<tr><td style="padding:20px 32px 0;text-align:center;"><p style="margin:0;display:inline-block;background:#2F6B4F;color:#F5EFE6;font-size:13px;font-weight:600;border-radius:999px;padding:8px 16px;">${plazo}</p></td></tr>` : ''}
<tr><td style="padding:24px 32px 32px;text-align:center;">
<a href="${WEB}/crea" style="display:inline-block;background:#8B5E3C;color:#F5EFE6;text-decoration:none;font-size:15px;font-weight:600;border-radius:999px;padding:14px 32px;">Terminar mi pedido</a>
<p style="margin:16px 0 0;font-size:12px;color:#A0826A;line-height:1.6;">Ábrelo desde el mismo móvil u ordenador donde lo creaste para ver tus diseños.<br />Si ya lo has pedido, ignora este email.</p>
</td></tr>
<tr><td style="padding:0 32px 28px;text-align:center;border-top:1px solid #EFE6D8;">
<p style="margin:18px 0 0;font-size:11px;color:#A0826A;line-height:1.6;">Te escribimos porque marcaste «Recuérdame mi diseño por email». Es el único recordatorio que te enviamos.
Si no quieres recibir más emails de Cuddlo, <a href="mailto:hello@cuddlo.pet?subject=Baja" style="color:#8B5E3C;">escríbenos</a>.</p>
</td></tr>
</table></td></tr></table></body></html>`
}

/**
 * Guarda el permiso del cliente y programa el recordatorio (una sola vez por cuenta).
 * Nunca lanza: si algo falla, el regalo de diseños sigue funcionando.
 */
export async function programarRecordatorio(db: SupabaseClient, user: User, ip: string | null) {
  try {
    if (user.app_metadata?.recordatorio) return // ya dio permiso antes: no repetimos
    const email = user.email || user.new_email
    if (!email) return

    const ahora = new Date()
    const permiso: Record<string, unknown> = { permiso_at: ahora.toISOString(), ip, email }

    const { data: diseno } = await db.from('designs')
      .select('render_url, pet_name, style')
      .eq('user_id', user.id).eq('status', 'done').not('render_url', 'is', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle()

    if (diseno?.render_url && process.env.RESEND_API_KEY) {
      const envio = new Date(ahora.getTime() + HORAS * 3600_000)
      const estilo = ESTILOS_PUBLICOS.find(e => e.id === diseno.style)?.nombre ?? diseno.style
      const mascota = diseno.pet_name?.trim() || null
      const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `Cuddlo <${process.env.RESEND_FROM ?? 'hello@cuddlo.pet'}>`,
        to: email,
        replyTo: 'hello@cuddlo.pet',
        subject: mascota ? `El diseño de ${mascota} te espera 🐾` : 'Tu diseño te espera 🐾',
        html: htmlRecordatorio({ mascota, estilo, renderUrl: diseno.render_url, plazo: plazoPara(envio) }),
        scheduledAt: envio.toISOString(),
      })
      if (error) console.error('[recordatorio] resend', error)
      else { permiso.resend_id = data?.id; permiso.envio_at = envio.toISOString() }
    } else if (!process.env.RESEND_API_KEY) {
      console.log('[recordatorio] sin RESEND_API_KEY, solo guardo el permiso')
    }

    await db.auth.admin.updateUserById(user.id, {
      app_metadata: { ...(user.app_metadata ?? {}), recordatorio: permiso },
    })
  } catch (e) {
    console.error('[recordatorio]', e)
  }
}
