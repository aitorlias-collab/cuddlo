// Lo que el navegador puede saber de cada estilo. Los prompts están en estilos.ts (solo servidor).
export type EstiloId = 'linea' | 'acuarela' | 'plano' | 'silueta' | 'cartoon' | 'pop' | 'noble' | 'lapiz' | 'navidad'
export type Encuadre = 'cabeza' | 'cuerpo'

export interface EstiloPublico {
  id: EstiloId
  nombre: string
  descripcion: string
  /** Se permite el acabado bordado con este estilo */
  bordable: boolean
  /** Muestra fija hecha con el salchicha de la web */
  muestra: string
}

const m = (id: EstiloId) => `/images/estilos/${id}.webp`

export const ESTILOS_PUBLICOS: EstiloPublico[] = [
  { id: 'navidad',  nombre: 'Navidad',         descripcion: 'Con gorro de Papá Noel y bufanda, para regalar en Navidad y Reyes', bordable: false, muestra: m('navidad') },
  { id: 'linea',    nombre: 'Línea fina',      descripcion: 'Retrato elegante de una sola tinta',       bordable: true,  muestra: m('linea') },
  { id: 'acuarela', nombre: 'Acuarela suave',  descripcion: 'Colores suaves, pintado a mano',           bordable: false, muestra: m('acuarela') },
  { id: 'plano',    nombre: 'Color plano',     descripcion: 'Ilustración moderna con pocos colores',    bordable: true,  muestra: m('plano') },
  { id: 'silueta',  nombre: 'Silueta minimal', descripcion: 'Solo su forma, en una tinta',              bordable: true,  muestra: m('silueta') },
  { id: 'cartoon',  nombre: 'Cartoon tierno',  descripcion: 'Cabeza grande y ojos brillantes',          bordable: false, muestra: m('cartoon') },
  { id: 'pop',      nombre: 'Pop art',         descripcion: 'Colores vivos, muy llamativo',             bordable: false, muestra: m('pop') },
  { id: 'noble',    nombre: 'Retrato noble',   descripcion: 'Vestido de rey o reina, como un óleo antiguo', bordable: false, muestra: m('noble') },
  { id: 'lapiz',    nombre: 'Lápiz realista',  descripcion: 'Boceto a grafito, con mucho detalle',      bordable: false, muestra: m('lapiz') },
]

export const ENCUADRES: { id: Encuadre; nombre: string }[] = [
  { id: 'cabeza', nombre: 'Solo la cabeza' },
  { id: 'cuerpo', nombre: 'Cuerpo entero' },
]

/** Toques rápidos que se añaden al detalle con un clic */
export const SUGERENCIAS = ['con pañuelo rojo', 'con gafas de sol', 'con corona', 'con lazo', 'con la lengua fuera', 'con gorro de Navidad']

export const DETALLE_MAX = 60
export const NOMBRE_MAX = 20
