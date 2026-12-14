import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { reduced } from '../tokens'

// When a page opens: strokes trace in, rules grow, then text rises in order.
export function useEnter(ref: RefObject<HTMLElement>, key: string, delay = 0.45) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || reduced) return
    const ctx = gsap.context(() => {
      const strokes = root.querySelectorAll<SVGGeometryElement>('[data-draw]')
      strokes.forEach((el) => { const len = el.getTotalLength?.() ?? 600; el.style.strokeDasharray = `${len}`; el.style.strokeDashoffset = `${len}` })
      const tl = gsap.timeline({ delay })
      tl.fromTo(root, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut', clearProps: 'clipPath' }, -0.25)
      tl.to(strokes, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.03 }, 0)
      tl.from(root.querySelectorAll('[data-rule]'), { scaleX: 0, transformOrigin: '0 50%', duration: 1, ease: 'expo.out', stagger: 0.04 }, 0.05)
      tl.from(root.querySelectorAll('[data-fade]'), { y: 16, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.045 }, 0.15)
    }, root)
    return () => ctx.revert()
  }, [ref, key, delay])
}
