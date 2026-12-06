// Animación: una copia de la imagen "vuela" desde la prenda hasta el icono del carrito.
export function volarAlCarrito(origen: HTMLElement | null, src: string | null) {
  if (typeof window === 'undefined' || !origen) return
  const destino = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-icon]'))
    .find(el => el.offsetParent !== null)
  if (!destino) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const a = origen.getBoundingClientRect()
  const b = destino.getBoundingClientRect()
  const lado = Math.min(a.width, a.height, 220)
  const clon = document.createElement(src ? 'img' : 'div')
  if (src && clon instanceof HTMLImageElement) clon.src = src
  Object.assign(clon.style, {
    position: 'fixed', zIndex: '9999', pointerEvents: 'none',
    left: `${a.left + a.width / 2 - lado / 2}px`, top: `${a.top + a.height / 2 - lado / 2}px`,
    width: `${lado}px`, height: `${lado}px`, objectFit: 'cover',
    borderRadius: '18px', background: '#F5EFE6', boxShadow: '0 12px 32px rgba(44,24,16,0.25)',
  } as CSSStyleDeclaration)
  document.body.appendChild(clon)

  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const anim = clon.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 120}px) scale(0.55)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.6 },
  ], { duration: 850, easing: 'cubic-bezier(0.5, 0, 0.4, 1)' })
  anim.onfinish = () => {
    clon.remove()
    destino.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 350 })
  }
}
