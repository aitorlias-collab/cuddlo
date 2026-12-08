// Eventos del embudo de /crea. Los recoge Cloudflare Zaraz (ya instalado en cuddlo.pet)
// y desde allí van al píxel de Meta. Si Zaraz no está (local, sin cookies) no hace nada.
// Los nombres que se mandan a Zaraz reutilizan los disparadores que ya existen en su panel:
//   start_design      -> StartDesign      (sube la foto)
//   customize_product -> CustomizeProduct (genera un diseño)
//   lead_submit       -> Lead             (deja su email)
//   add_to_cart       -> AddToCart        (añade al carrito; disparador nuevo en Zaraz)
type Zaraz = { track: (nombre: string, datos?: Record<string, unknown>) => void }

const NOMBRES = {
  foto_subida: 'start_design',
  diseno_creado: 'customize_product',
  email_dejado: 'lead_submit',
  anadido_carrito: 'add_to_cart',
} as const

export function medir(evento: keyof typeof NOMBRES, datos?: Record<string, unknown>) {
  try {
    const z = (window as unknown as { zaraz?: Zaraz }).zaraz
    z?.track(NOMBRES[evento], datos)
  } catch {
    // nunca romper la compra por la medición
  }
}
