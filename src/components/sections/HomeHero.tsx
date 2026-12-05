'use client'

import { motion } from 'framer-motion'
import { useLanguage } from '@/hooks/useLanguage'

const heroText = {
  hidden: {},
  show: { transition: { staggerChildren: 0.13, delayChildren: 0.1 } },
}
const item = {
  hidden: { opacity: 0, y: 26 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
}

export default function HomeHero() {
  const { t } = useLanguage()

  return (
    <section
      className="relative pt-40 pb-32 lg:pt-48 lg:pb-40"
      style={{ background: 'linear-gradient(to bottom, #F5EFE6 0%, #FDFAF6 100%)' }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "url('/images/pattern-cuddlo-paws.png')",
          backgroundSize: '280px',
          backgroundRepeat: 'repeat',
          opacity: 0.25,
        }}
      />
      <div className="relative z-[1] max-w-4xl mx-auto px-6 lg:px-10 text-center">
        <motion.div
          variants={heroText}
          initial="hidden"
          animate="show"
          className="flex flex-col items-center gap-8"
        >
          <motion.div
            variants={item}
            className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full
                       border border-sand/40 text-brown/75 text-sm tracking-wide"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-brown/50 flex-shrink-0" />
            {t.homeHero.eyebrow}
          </motion.div>

          <motion.h1
            variants={item}
            className="font-serif font-bold text-ink"
            style={{
              fontSize: 'clamp(2.75rem, 6.5vw, 5rem)',
              lineHeight: 1.06,
              letterSpacing: '-0.01em',
              textWrap: 'balance',
            } as React.CSSProperties}
          >
            {t.homeHero.title}
          </motion.h1>

          <motion.p
            variants={item}
            className="text-base lg:text-xl text-ink/60 leading-relaxed max-w-[52ch]"
          >
            {t.homeHero.subtitle}
          </motion.p>

          <motion.div variants={item} className="flex flex-col sm:flex-row items-center gap-4">
            <a
              href="/crea"
              className="bg-brown text-cream px-11 py-4 rounded-full text-base font-medium
                         hover:bg-[#7A5235] transition-colors duration-300
                         shadow-[0_4px_20px_rgba(139,94,60,0.22)]"
            >
              {t.homeHero.cta}
            </a>
            <a
              href="#product-lines"
              className="text-brown px-6 py-4 text-base font-medium underline-offset-4 hover:underline"
            >
              {t.homeHero.ctaSecondary}
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
