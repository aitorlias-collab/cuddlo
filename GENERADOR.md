# Generador de renders (/crea): cómo activarlo

La página `/crea` ya está en el código pero no sale en el menú ni en Google (`noindex`).
Hasta que se configuren las claves, muestra "El registro aún no está configurado" y no gasta nada.

## Circuito completo

1. El cliente entra en `/crea` y se registra (Google o enlace por email) → **Supabase Auth**.
2. Sube una foto, elige estilo y escribe un detalle corto → `POST /api/generate`.
3. El servidor comprueba los límites en Supabase (`claim_generation`): 3 renders por cuenta,
   300 al día en toda la web, 10 al día por IP. Los fallidos no cuentan.
4. Guarda la foto en R2 (`generador/fotos/…`), llama a OpenAI con la plantilla del estilo
   (`src/lib/estilos.ts`, solo servidor) y guarda el PNG transparente en R2 (`generador/renders/…`).
5. El mockup se pinta en el navegador sobre la silueta de la prenda (`src/components/crea/Mockup.tsx`).
6. "Añadir al carrito" usa las variantes de Shopify de siempre y pega a la línea:
   Diseño, Tamaño logo, Acabado, Corte, Color, Talla y, ocultos para el cliente,
   `_render` (URL del PNG), `_diseno_id` y `_detalle`.
7. Checkout normal en shop.cuddlo.pet. En el pedido de Shopify, en cada línea, aparece el enlace
   `_render` para producir.

## Pasos para activarlo (una vez)

1. **Supabase**: crear proyecto "cuddlo" (región UE), ejecutar `supabase/migrations/0001_generador.sql`.
   - Authentication → Providers: activar Email (magic link) y Google.
   - Authentication → URL Configuration: Site URL `https://cuddlo.pet`, Redirect URLs
     `https://cuddlo.pet/crea` y `http://localhost:3000/crea`.
2. **Google**: crear credenciales OAuth en Google Cloud y pegarlas en Supabase (Supabase lo explica en la pantalla del proveedor).
3. **OpenAI**: crear API key y poner un límite de gasto mensual en Billing → Limits.
4. **Cloudflare** (Workers → cuddlo → Settings → Variables):
   - Texto: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (o añadirlas a `next.config.mjs`).
   - Secret: `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`. (configuradas el 05/12/2026 para Production y Previews)
   - Ojo: las versiones de prueba (Previews Base) tienen sus propias copias de los secretos; al cambiar uno hay que cambiarlo en Production y en Previews, y subir una versión nueva.
5. **Prompts**: sustituir los de `src/lib/estilos.ts` por los de Aitor.
6. Probar en la URL de preview y, si todo va bien, enlazar `/crea` desde la home y quitar el `noindex`.

## Cambiar límites sin tocar código

Variables opcionales: `GEN_FREE_LIMIT`, `GEN_GLOBAL_DAILY`, `GEN_IP_DAILY`,
`OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`.

Dar renders extra a un cliente (SQL en Supabase):
`insert into credit_grants (user_id, extra, note) values ('<id>', 3, 'compra') on conflict (user_id) do update set extra = credit_grants.extra + 3;`
