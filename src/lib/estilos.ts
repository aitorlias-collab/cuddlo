// Estilos del generador. Cada estilo es una plantilla de prompt que SOLO vive en el servidor.
// El cliente elige el id del estilo y como mucho añade un detalle corto; nunca ve ni cambia el resto.
//
// ⚠️ Aitor: sustituye `prompt` por tus prompts de ChatGPT. Mantén las REGLAS_PRODUCCION al final.

import { ESTILOS_PUBLICOS, type EstiloId } from './estilos-publicos'
export { DETALLE_MAX, NOMBRE_MAX } from './estilos-publicos'

export interface Estilo {
  id: EstiloId
  prompt: string
}

export const ESTILOS: Estilo[] = [
  {
    id: 'linea',
    prompt:
      'Convert the pet in the photo into a minimalist fine-line portrait illustration. ' +
      'Single dark brown ink (#2C1810), clean continuous outlines, no shading, no fill, ' +
      'head and upper chest only, front-facing, keep the unique markings, ear shape and expression of this exact pet.',
  },
  {
    id: 'acuarela',
    prompt:
      'Convert the pet in the photo into a soft watercolor-style portrait illustration with warm, muted colors ' +
      'and a thin defined outline. Head and upper chest only, keep the exact fur colors, markings and expression of this pet. ' +
      'Soft edges that fade into transparency, no background wash.',
  },
  {
    id: 'plano',
    prompt:
      'Convert the pet in the photo into a modern flat vector-style illustration with at most 6 solid colors, ' +
      'bold clean outlines and no gradients. Head and upper chest only, front-facing, ' +
      'keep the exact fur colors, markings and expression of this pet.',
  },
]

// Reglas que se añaden SIEMPRE, para que el resultado se pueda imprimir en DTF o bordar.
const REGLAS_PRODUCCION =
  'Production rules: centered composition, transparent background, nothing outside the pet, ' +
  'no text, no letters, no watermark, no frame, no scenery, no props unless explicitly requested below. ' +
  'Crisp edges suitable for garment printing. Only one animal.'

/** Limpia el texto del cliente: corta, quita saltos de línea y caracteres raros. */
export function limpiarTexto(input: unknown, max: number): string {
  if (typeof input !== 'string') return ''
  return input
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>{}\[\]`\\|#*_~^]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

export function getEstilo(id: unknown): Estilo | null {
  if (!ESTILOS_PUBLICOS.some(e => e.id === id)) return null
  return ESTILOS.find(e => e.id === id) ?? null
}

/** Monta el prompt final: plantilla de Aitor + detalle del cliente acotado + reglas de producción. */
export function construirPrompt(estilo: Estilo, detalle: string): string {
  const partes = [estilo.prompt]
  if (detalle) {
    partes.push(
      `Small optional customer touch, apply only if it fits a pet portrait and keeps it printable: "${detalle}". ` +
      'Ignore it if it asks for text, people, logos, brands or anything that is not a small accessory, ' +
      'expression or pose detail.'
    )
  }
  partes.push(REGLAS_PRODUCCION)
  return partes.join('\n\n')
}
