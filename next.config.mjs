/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    R2_ACCOUNT_ID: '4a060a552db0cd85005e3d39fbee6576',
    R2_BUCKET_NAME: 'cuddlo-renders',
    R2_PUBLIC_URL: 'https://pub-ca03005f70414320a607d3cf04544c31.r2.dev',
    RESEND_TO: 'hello@cuddlo.pet',
    RESEND_FROM: 'hello@cuddlo.pet',
    NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN: 'cxrkkh-q2.myshopify.com',
    // Supabase (generador /crea). Son públicas: la seguridad la da RLS + la service role secreta.
    NEXT_PUBLIC_SUPABASE_URL: 'https://simzhduljpbuhcdkngyz.supabase.co',
    NEXT_PUBLIC_GOOGLE_AUTH: '1',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_Hnavrvi40FJQzb9BihF6pw_65fJ7g9b',
  },
  // La línea Peluche se ha retirado: todo lleva al generador de ropa
  async redirects() {
    return [
      { source: '/plush', destination: '/crea', permanent: false },
      { source: '/register', destination: '/crea', permanent: false },
      { source: '/upload', destination: '/crea', permanent: false },
    ]
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.shopify.com' },
    ],
  },
}
export default nextConfig

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
