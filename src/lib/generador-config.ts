// Límites y parámetros del generador. Se pueden cambiar con variables de entorno sin tocar código.
function num(v: string | undefined, def: number) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : def
}

export const GEN_CONFIG = {
  /** Renders gratis por cuenta */
  freeLimit: num(process.env.GEN_FREE_LIMIT, 3),
  /** Tope de renders en 24 h para toda la web (red de seguridad de gasto) */
  globalDaily: num(process.env.GEN_GLOBAL_DAILY, 300),
  /** Tope de renders en 24 h desde la misma IP */
  ipDaily: num(process.env.GEN_IP_DAILY, 10),
  /** Modelo y calidad de OpenAI (se deciden en la prueba de calidad) */
  model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-flare',
  quality: (process.env.OPENAI_IMAGE_QUALITY || 'medium') as 'low' | 'medium' | 'high',
  /** Fotos realistas en prenda por cuenta en 24 h, y tope global diario */
  mockupUserDaily: num(process.env.GEN_MOCKUP_USER_DAILY, 12),
  mockupGlobalDaily: num(process.env.GEN_MOCKUP_GLOBAL_DAILY, 500),
  /** Foto de entrada: tamaño máximo */
  maxPhotoBytes: 10 * 1024 * 1024,
}
