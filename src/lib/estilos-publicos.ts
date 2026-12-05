// Lo que el navegador puede saber de cada estilo. Los prompts están en estilos.ts (solo servidor).
export type EstiloId = 'linea' | 'acuarela' | 'plano'

export interface EstiloPublico {
  id: EstiloId
  nombre: string
  descripcion: string
  /** Se permite el acabado bordado con este estilo */
  bordable: boolean
}

export const ESTILOS_PUBLICOS: EstiloPublico[] = [
  { id: 'linea',    nombre: 'Línea fina',     descripcion: 'Retrato elegante de una sola tinta',   bordable: true },
  { id: 'acuarela', nombre: 'Acuarela suave', descripcion: 'Colores suaves, pintado a mano',       bordable: false },
  { id: 'plano',    nombre: 'Color plano',    descripcion: 'Ilustración moderna con pocos colores', bordable: true },
]

export const DETALLE_MAX = 60
export const NOMBRE_MAX = 20
