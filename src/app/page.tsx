import type { Metadata } from 'next'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import HomeHero from '@/components/sections/HomeHero'
import HomeProductLines from '@/components/sections/HomeProductLines'
import HomeHowItWorks from '@/components/sections/HomeHowItWorks'
import HomeFinalCTA from '@/components/sections/HomeFinalCTA'

export const metadata: Metadata = {
  title: 'Cuddlo — Tu mascota, en tu ropa',
  description:
    'Sudaderas, camisetas y tote bags con la ilustración de tu mascota. Sube una foto y mira tu diseño en la prenda al momento.',
}

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <HomeHero />
        <div className="h-px bg-[#C4A882]/30" />
        <HomeProductLines />
        <div className="h-px bg-[#C4A882]/30" />
        <HomeHowItWorks />
        <div className="h-px bg-[#C4A882]/30" />
        <HomeFinalCTA />
      </main>
      <Footer />
    </>
  )
}
