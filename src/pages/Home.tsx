import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { reduced } from '../tokens'
import { BustCanvas } from '../three/Bust'
import { go, live, useSite } from '../route'
import { ROOMS } from '../rooms'
import { subject } from '../content'

export function Home() {
  const rot = useRef<HTMLSpanElement>(null)
  const vox = useRef<HTMLElement>(null)
  const hover = useSite((s) => s.hover)
  const name = useRef<HTMLHeadingElement>(null)
  // the name is traced in outline first, then inked
  useEffect(() => {
    const el = name.current
    if (!el) return
    const ctx = gsap.context(() => {
      gsap.timeline()
        .fromTo(el.children, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.2, ease: 'expo.out', stagger: 0.12, delay: 0.4 })
        .to(el, { color: 'rgba(228, 238, 255, 0.92)', duration: reduced ? 0 : 1.6, ease: 'power2.inOut' }, reduced ? 0 : 1.6)
    })
    return () => ctx.revert()
  }, [])
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const deg = (((live.yaw * 180) / Math.PI) % 360 + 360) % 360
      if (rot.current) rot.current.textContent = deg.toFixed(0).padStart(3, '0')
      if (vox.current) vox.current.textContent = live.vox.toLocaleString('en')
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="home">
      <div className="hero">
        <div className="bust" aria-hidden>
          <BustCanvas active />
          <svg className="bust-dims" viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1="6" y1="4" x2="94" y2="4" /><line x1="6" y1="2" x2="6" y2="6" /><line x1="94" y1="2" x2="94" y2="6" />
            <line x1="3" y1="10" x2="3" y2="92" /><line x1="1.5" y1="10" x2="4.5" y2="10" /><line x1="1.5" y1="92" x2="4.5" y2="92" />
            <line x1="12" y1="88" x2="22" y2="88" className="dash" /><line x1="78" y1="88" x2="88" y2="88" className="dash" />
          </svg>
          <span className="tag t1 mono">Rotation <b ref={rot}>000</b>°</span>
          <span className="tag t2 mono">Pixels · <b ref={vox}>0</b></span>
          <span className="tag t3 mono">Subject · N. Pillai</span>
          <span className="tag t4 mono">Move through her · click to rebuild</span>
        </div>
        <div className="hero-text">
          <h1 className="hero-name" ref={name}><span>Namrata</span><span>Pillai</span></h1>
          <p className="hero-sub mono">Designer &amp; developer // B.Tech CSE, Karunya // interfaces, front-end engineering &amp; applied AI</p>
        </div>
        <aside className="spec-col mono">
          <div><span>Status</span><b><i className="live" />Open to internships</b></div>
          <div><span>Location</span><b>10°56′N 76°44′E</b><em>{subject.location}</em></div>
          <div><span>Rooms</span><b>08</b></div>
          <div><span>Revision</span><b>2026.12</b></div>
        </aside>
      </div>

      <div className="schedule-list">
        <span className="sl-head mono">Room schedule</span>
        {ROOMS.map((r) => (
          <button key={r.id} className={`sl-row ${hover === r.id ? 'on' : ''}`} onClick={() => go('/' + r.id)}
            onPointerEnter={() => useSite.setState({ hover: r.id })} onPointerLeave={() => useSite.setState({ hover: null })}>
            <span className="mono">{r.no}</span><b>{r.name}</b><em className="mono">{r.use}</em>
          </button>
        ))}
      </div>

      <div className="rise-hint mono" aria-hidden>
        <span className="h0">Scroll to raise the plan</span>
        <span className="h1">Pick a room</span>
        <i><b /></i>
      </div>
    </div>
  )
}
