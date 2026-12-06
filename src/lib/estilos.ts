// Estilos del generador. Cada estilo es una plantilla de prompt que SOLO vive en el servidor.
// El cliente elige el id del estilo y como mucho añade un detalle corto; nunca ve ni cambia el resto.
//
// ⚠️ Aitor: sustituye `prompt` por tus prompts de ChatGPT. Mantén las REGLAS_PRODUCCION al final.

import { ESTILOS_PUBLICOS, type EstiloId, type Encuadre } from './estilos-publicos'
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
      'keep the unique markings, ear shape and expression of this exact pet.',
  },
  {
    id: 'acuarela',
    prompt:
      'Convert the pet in the photo into a soft watercolor-style portrait illustration with warm, muted colors ' +
      'and a thin defined outline. Keep the exact fur colors, markings and expression of this pet. ' +
      'Soft edges that fade into transparency, no background wash.',
  },
  {
    id: 'plano',
    prompt:
      'Convert the pet in the photo into a modern flat vector-style illustration with at most 6 solid colors, ' +
      'bold clean outlines and no gradients. Keep the exact fur colors, markings and expression of this pet.',
  },
  {
    id: 'silueta',
    prompt:
      'Convert the pet in the photo into a minimalist solid silhouette in a single dark brown color (#2C1810). ' +
      'No inner details except tiny negative-space accents for the eye and ear, so the breed and pose of this exact pet ' +
      'are instantly recognizable from the outline alone. Clean smooth vector edges.',
  },
  {
    id: 'cartoon',
    prompt:
      'Convert the pet in the photo into a cute kawaii cartoon character: slightly oversized head, big shiny eyes, ' +
      'soft rounded shapes, clean outlines and cheerful flat colors with gentle cel shading. ' +
      'Keep the real fur colors and markings of this exact pet so the owner recognizes it.',
  },
  {
    id: 'pop',
    prompt:
      'Convert the pet in the photo into a bold pop-art portrait inspired by 1960s screen prints: ' +
      'high-contrast posterized shapes, 4 to 5 vivid saturated colors, thick black outlines, subtle halftone dot texture. ' +
      'Keep the likeness, markings and expression of this exact pet.',
  },
  {
    id: 'noble',
    prompt:
      'Convert the pet in the photo into a classic Renaissance royal oil-painting portrait: the pet wears an elegant ' +
      'velvet royal cloak with an ermine collar and a small golden medallion, rich warm oil-paint texture and soft dramatic light. ' +
      'Keep the face, fur colors and markings of this exact pet. Only the pet and its outfit, no painted background.',
  },
  {
    id: 'lapiz',
    prompt:
      'Convert the pet in the photo into a realistic graphite pencil sketch: fine hatching, delicate tonal shading in greys, ' +
      'visible pencil strokes and highly detailed fur and eyes. Keep the exact likeness and markings of this pet. ' +
      'Strokes fade softly at the edges into transparency.',
  },
  {
    id: 'navidad',
    prompt:
      'Convert the pet in the photo into a festive Christmas royal oil-painting portrait: the pet wears a rich red velvet cape ' +
      'with soft white fur trim and a small golden crown decorated with green holly leaves and red berries, surrounded by a few ' +
      'delicate golden sparkles close to the figure. Warm, elegant oil-paint texture and soft light, gift-worthy and joyful. ' +
      'Keep the face, fur colors and markings of this exact pet. Only the pet, its outfit and the sparkles, no painted background.',
  },
]

const ENCUADRE_PROMPT: Record<Encuadre, string> = {
  cabeza: 'Framing: head and upper chest only, front-facing.',
  cuerpo: 'Framing: the whole body of the pet, from ears to paws, in a natural sitting or standing pose.',
}

export function getEncuadre(input: unknown): Encuadre {
  return input === 'cuerpo' ? 'cuerpo' : 'cabeza'
}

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
export function construirPrompt(estilo: Estilo, detalle: string, encuadre: Encuadre = 'cabeza'): string {
  const partes = [estilo.prompt, ENCUADRE_PROMPT[encuadre]]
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
