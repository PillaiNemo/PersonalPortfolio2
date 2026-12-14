import { useEffect, useRef, useState } from 'react'
import { go, live, parse, useSite } from '../route'
import { ROOMS, PLAN } from '../rooms'
import { subject } from '../content'

const NAV: [string, string][] = [['/', 'Plan'], ['/projects', 'Projects'], ['/experience', 'Experience'], ['/about', 'About'], ['/contact', 'Contact']]

// the drawing frame, title block, navigation, compass and status line that sit on every page
export function Chrome() {
  const path = useSite((s) => s.path)
  const { room } = parse(path)
  const compass = useRef<SVGGElement>(null)
  const elev = useRef<HTMLSpanElement>(null)
  const [w, setW] = useState(window.innerWidth)
  useEffect(() => {
    const onR = () => setW(window.innerWidth)
    window.addEventListener('resize', onR)
    let raf = 0
    const tick = () => {
      compass.current?.setAttribute('transform', `rotate(${(-live.az * 180) / Math.PI})`)
      const r = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rise') || '0')
      if (elev.current) elev.current.textContent = `+${(r * 2.3).toFixed(2)} m`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onR) }
  }, [])
  return (
    <>
      <div className="frame" aria-hidden>
        <i className="arrow t" /><i className="arrow b" /><i className="arrow l" /><i className="arrow r" />
        <div className="zones top">{'ABCDEFGH'.split('').map((z) => <span key={z}>{z}</span>)}</div>
        <div className="zones left">{'1234'.split('').map((z) => <span key={z}>{z}</span>)}</div>
      </div>

      <button className="title-block" onClick={() => go('/')} aria-label="Back to the floor plan">
        <b>{subject.name} · Portfolio</b>
        <span>// Drawing set no. NP-2026 //</span>
        <span>// Designer &amp; developer //</span>
      </button>

      <nav className="nav" aria-label="Main">
        <div className="nav-box">
          {NAV.map(([p, t], i) => {
            const on = p === '/' ? !room : path.startsWith(p)
            return (
              <span key={p} className="nav-item">
                {i > 0 && <em aria-hidden>//</em>}
                <button className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => go(p)}>
                  <span className="mono">{String(i + 1).padStart(2, '0')}.</span> {t}
                </button>
              </span>
            )
          })}
        </div>
        <div className="nav-dim" aria-hidden><i /><span>{w} px</span><i /></div>
      </nav>

      <svg className="compass" viewBox="-50 -50 100 100" aria-hidden>
        <circle r="30" className="c1" />
        <circle r="22" className="c2" />
        <g ref={compass}>
          <path d="M0 -44 L6 -6 L0 0 L-6 -6 Z" className="n" />
          <path d="M0 44 L6 6 L0 0 L-6 6 Z" />
          <path d="M-44 0 L-6 -6 L0 0 L-6 6 Z" />
          <path d="M44 0 L6 -6 L0 0 L6 6 Z" />
          <text y="-46" textAnchor="middle">N</text>
        </g>
      </svg>

      <div className="status mono" aria-hidden>
        <span>Scale 1:100</span><span>Elev <span ref={elev}>+0.00 m</span></span>
        <span>{room ? `Room ${room.no} · ${room.use}` : 'Ground floor plan'}</span>
      </div>

      {room && <KeyPlan current={room.id} />}
      <a className="resume mono" href={subject.resume} target="_blank" rel="noreferrer">Résumé ↗</a>
    </>
  )
}

// a small plan in the corner: where you are, and a shortcut to every other room
export function KeyPlan({ current }: { current: string }) {
  const s = 7 // px per metre
  return (
    <svg className="keyplan" viewBox={`${PLAN.x0 * s - 6} ${PLAN.z0 * s - 16} ${(PLAN.x1 - PLAN.x0) * s + 12} ${(PLAN.z1 - PLAN.z0) * s + 22}`} role="navigation" aria-label="Key plan">
      <text x={PLAN.x0 * s} y={PLAN.z0 * s - 5} className="kp-t">KEY PLAN</text>
      {ROOMS.map((r) => (
        <g key={r.id} className={`kp-room ${r.id === current ? 'on' : ''}`} onClick={() => go('/' + r.id)} role="link" tabIndex={0} aria-label={r.name}
          onKeyDown={(e) => { if (e.key === 'Enter') go('/' + r.id) }}>
          <rect x={r.x * s} y={r.z * s} width={r.w * s} height={r.d * s} />
          <text x={(r.x + r.w / 2) * s} y={(r.z + r.d / 2) * s + 3} textAnchor="middle">{r.no}</text>
        </g>
      ))}
    </svg>
  )
}
