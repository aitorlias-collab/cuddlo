import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Studio from '@/components/crea/Studio'

export const metadata = {
  title: 'Crea tu diseño — Cuddlo',
  description: 'Sube una foto de tu mascota y mira al momento cómo queda en tu sudadera, camiseta o tote.',
  robots: { index: false }, // hasta que Aitor lo publique
}

export default function CreaPage() {
  return (
    <main>
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-28 pb-20">
        <header className="text-center mb-10">
          <h1 className="font-serif text-4xl sm:text-5xl text-ink mb-3">Tu mascota, en tu ropa. Ahora mismo.</h1>
          <p className="text-ink/60 max-w-xl mx-auto">
            Sube una foto, elige un estilo y mira cómo queda en tu prenda antes de pagar. Los 3 primeros diseños son gratis.
          </p>
        </header>
        <Studio />
      </div>
      <Footer />
    </main>
  )
}
