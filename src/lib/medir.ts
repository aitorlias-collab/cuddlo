// Eventos del embudo de /crea. Los recoge Cloudflare Zaraz (ya instalado en cuddlo.pet)
// y desde allí se mandan al píxel de Meta. Si Zaraz no está (local, sin cookies) no hace nada.
type Zaraz = { track: (nombre: string, datos?: Record<string, unknown>) => void }

export function medir(nombre: 'foto_subida' | 'diseno_creado' | 'email_dejado' | 'anadido_carrito', datos?: Record<string, unknown>) {
  try {
    const z = (window as unknown as { zaraz?: Zaraz }).zaraz
    z?.track(nombre, datos)
  } catch {
    // nunca romper la compra por la medición
  }
}
