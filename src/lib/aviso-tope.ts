import type { SupabaseClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

// Avisa por email (una vez al día por tope) cuando el generador llega a un tope diario global.
// Nunca lanza: si algo falla, el cliente sigue recibiendo su mensaje normal.
export async function avisarTope(db: SupabaseClient, tipo: 'disenos' | 'fotos_prenda', tope: number) {
  try {
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
    const { error } = await db.from('avisos_tope').insert({ tipo, dia })
    if (error) return // ya avisado hoy (clave duplicada) o tabla no disponible
    if (!process.env.RESEND_API_KEY) {
      console.log('[aviso-tope] sin RESEND_API_KEY:', tipo, tope)
      return
    }
    const que = tipo === 'disenos' ? 'diseños' : 'fotos en prenda'
    const variable = tipo === 'disenos' ? 'GEN_GLOBAL_DAILY' : 'GEN_MOCKUP_GLOBAL_DAILY'
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `Cuddlo <${process.env.RESEND_FROM ?? 'hello@cuddlo.pet'}>`,
      to: process.env.AVISO_TOPE_TO ?? process.env.RESEND_TO ?? 'hello@cuddlo.pet',
      subject: `Aviso /crea: tope de ${que} alcanzado (${tope} en 24 h)`,
      html: `<p>El generador de /crea ha llegado al tope de <b>${tope} ${que}</b> en las últimas 24 horas.</p>
<p>Desde ahora, quien intente crear más ve "hay mucha demanda" hasta que pasen horas y bajen las cuentas.</p>
<p>Si quieres subir el tope, cambia la variable <code>${variable}</code> en Cloudflare (Workers → cuddlo → Settings → Variables) o pídeselo a Claude.</p>
<p>Este aviso se manda como mucho una vez al día.</p>`,
    })
  } catch (e) {
    console.error('[aviso-tope]', e)
  }
}
