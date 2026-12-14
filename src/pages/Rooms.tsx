import { useEffect, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { go, live } from '../route'
import { ROOMS, type Room } from '../rooms'
import { useEnter } from '../ui/enter'
import { Exploded, type Layer } from '../three/Exploded'
import { cases, education, leadership, skills, subject, wins } from '../content'
import { reduced } from '../tokens'

/* ---------- the panel every room opens into ---------- */
function Panel({ room, kick, title, lede, back, children, wide }: { room: Room; kick?: string; title?: string; lede?: string; back?: [string, string]; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const key = location.pathname
  useEnter(ref, key)
  const i = ROOMS.indexOf(room)
  const prev = ROOMS[(i + ROOMS.length - 1) % ROOMS.length], next = ROOMS[(i + 1) % ROOMS.length]
  const onScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget
    live.panel = el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0
  }
  return (
    <section className={`panel ${wide ? 'wide' : ''}`} ref={ref} onScroll={onScroll} aria-labelledby="panel-h">
      <header className="panel-head">
        <button className="back mono" data-fade onClick={() => go(back?.[0] ?? '/')}>← {back?.[1] ?? 'Floor plan'}</button>
        <div className="cells mono" data-fade>
          <span><em>Room</em>{room.no}</span><span><em>Use</em>{room.use}</span><span><em>Area</em>{Math.round(room.w * room.d)} m²</span><span><em>Scale</em>1:50</span>
        </div>
        <i className="rule" data-rule />
        {kick && <span className="kick mono" data-fade>{kick}</span>}
        <h1 id="panel-h" data-fade>{title ?? room.name}</h1>
        <p className="lede" data-fade>{lede ?? room.lede}</p>
      </header>
      <div className="panel-body">{children}</div>
      <footer className="panel-foot mono" data-fade>
        <button onClick={() => go('/' + prev.id)}>← {prev.no} {prev.name}</button>
        <button onClick={() => go('/' + next.id)}>{next.no} {next.name} →</button>
      </footer>
    </section>
  )
}

/* ---------- 01 Projects ---------- */
const projects = cases.filter((c) => c.kind === 'PROJECT')

function Thumb({ n }: { n: number }) {
  // a tiny axonometric stack, one slab per layer
  const layers = LAYERS[projects[n].id].length
  return (
    <svg viewBox="0 0 120 90" className="thumb" aria-hidden>
      {Array.from({ length: layers }, (_, i) => {
        const y = 20 + i * (55 / layers)
        return <path key={i} data-draw d={`M60 ${y} L100 ${y + 12} L60 ${y + 24} L20 ${y + 12} Z`} />
      })}
      <line data-draw x1="20" y1="10" x2="20" y2="86" className="dash" />
      <line data-draw x1="100" y1="10" x2="100" y2="86" className="dash" />
    </svg>
  )
}

function Projects({ room }: { room: Room }) {
  return (
    <Panel room={room}>
      <div className="proj-list">
        {projects.map((c, i) => (
          <button key={c.id} className="proj" onClick={() => go(`/projects/${c.id}`)} data-fade>
            <Thumb n={i} />
            <span className="mono no">A-20{i + 1} · {c.when}</span>
            <b>{c.title}</b>
            <span className="one">{c.one}</span>
            <span className="tags">{c.tags.map((t) => <i key={t}>{t}</i>)}</span>
            <span className="open mono">Open drawing →</span>
          </button>
        ))}
      </div>
    </Panel>
  )
}

// [Placeholder] architecture layers per project, top (what users see) to bottom (where data lives)
const LAYERS: Record<string, Layer[]> = {
  campus: [
    { k: 'cards', t: 'Pages', d: 'React Router views: news hub, schedule, facility booking and feedback.' },
    { k: 'grid', t: 'Component library', d: 'Reusable parts, including the signature ticket-edge card.' },
    { k: 'slab', t: 'Styles', d: 'Palette, layered type and spacing, in Tailwind.' },
    { k: 'node', t: 'Data layer', d: '[Placeholder] Where the content comes from: JSON, API, or CMS.' },
  ],
  habitx: [
    { k: 'cards', t: 'Interface · React 19', d: 'Dashboard, streaks and the 3D hero, typed end to end.' },
    { k: 'grid', t: 'Hooks & state', d: 'Custom hooks for habits, streak maths and optimistic updates.' },
    { k: 'node', t: 'Supabase client', d: 'Queries and realtime subscriptions from the browser.' },
    { k: 'slab', t: 'Auth', d: 'Email and Google OAuth, with protected routes.' },
    { k: 'cyl', t: 'Postgres', d: 'Habits, check-ins and users, with row-level security.' },
  ],
  news: [
    { k: 'cards', t: 'Flask views', d: 'A small web UI: pick a topic, read three lines.' },
    { k: 'node', t: 'News fetch', d: 'Pulls current articles from a news API.' },
    { k: 'grid', t: 'Transformer · BART', d: 'Hugging Face summarisation model, chunked for long articles.' },
    { k: 'cyl', t: 'Summaries', d: '[Placeholder] Cached results so repeat reads are instant.' },
  ],
}

function ProjectDetail({ room, id }: { room: Room; id: string }) {
  const n = projects.findIndex((c) => c.id === id)
  const c = projects[n]
  const layers = LAYERS[id]
  const [active, setActive] = useState(0)
  const progress = useRef({ p: 0 })
  const box = useRef<HTMLDivElement>(null)
  useEnter(box, id, 0.7)
  // explode on arrival, then scrolling over the drawing pulls it apart or closes it
  useEffect(() => {
    progress.current.p = 0
    const tw = gsap.to(progress.current, { p: 0.75, duration: reduced ? 0 : 1.8, delay: 0.6, ease: 'power3.inOut' })
    const el = box.current
    const onWheel = (e: WheelEvent) => { e.preventDefault(); tw.kill(); progress.current.p = Math.min(1, Math.max(0, progress.current.p + e.deltaY * 0.0012)) }
    el?.addEventListener('wheel', onWheel, { passive: false })
    return () => { tw.kill(); el?.removeEventListener('wheel', onWheel) }
  }, [id])
  if (!c) return null
  const l = layers[active]
  const sib = projects[(n + 1) % projects.length]
  return (
    <>
      <Panel room={room} kick={`Drawing A-20${n + 1} · Exploded axonometric · ${c.when}`} title={c.title} lede={c.one} back={['/projects', 'Projects']}>
        <div className="notes">
          <h3 className="notes-h mono" data-fade>General notes</h3>
          <p data-fade><b>1. Problem.</b> {c.problem}</p>
          <p data-fade><b>2. Approach.</b> {c.approach}</p>
          <p data-fade><b>3. Result.</b> {c.result}</p>
          <h3 className="notes-h mono" data-fade>Legend</h3>
          <div className="tags" data-fade>{c.tags.map((t) => <i key={t}>{t}</i>)}</div>
          <div className="row" data-fade>
            {c.source && <a className="btn" href={c.source} target="_blank" rel="noreferrer">Source ↗</a>}
            <button className="btn ghost" onClick={() => go(`/projects/${sib.id}`)}>Next: {sib.title} →</button>
          </div>
        </div>
      </Panel>
      <div className="drawing" ref={box}>
        <div className="drawing-head mono"><span>A-20{n + 1}</span><span>Exploded axonometric</span><span>NTS</span></div>
        <Exploded layers={layers} progress={progress.current} active={active} setActive={setActive} />
        <div className="detail" aria-live="polite">
          <span className="mono">Detail {String(active + 1).padStart(2, '0')} / {String(layers.length).padStart(2, '0')}</span>
          <b>{l.t}</b>
          <p>{l.d}</p>
          <span className="hint mono">Scroll over the drawing to explode · drag to turn · click a layer</span>
        </div>
      </div>
    </>
  )
}

/* ---------- 02 Experience ---------- */
function Experience({ room }: { room: Room }) {
  const interns = cases.filter((c) => c.kind === 'INTERNSHIP')
  const floors = [
    { lvl: '2028', future: true, rooms: [{ t: 'Graduation', s: 'B.Tech CSE · Karunya', d: 'Planned' }] },
    { lvl: '2026', rooms: interns.filter((c) => c.when.includes('2026')).map((c) => ({ t: c.title, s: c.one, d: c.when })) },
    { lvl: '2025', rooms: interns.filter((c) => c.when.includes('2025')).map((c) => ({ t: c.title, s: c.one, d: c.when })) },
    { lvl: '2024', rooms: [{ t: 'Starts B.Tech CSE', s: 'Karunya Institute of Technology and Sciences', d: '2024' }] },
  ]
  return (
    <Panel room={room}>
      <div className="section-cut">
        <span className="cut-label mono" data-fade>Section A–A</span>
        {floors.map((f) => (
          <div key={f.lvl} className={`floor ${f.future ? 'future' : ''}`}>
            <div className="level mono" data-fade><i className="tri" />+{f.lvl}</div>
            <div className="rooms">
              {f.rooms.map((r) => (
                <div key={r.t} className="cell" data-fade><span className="mono">{r.d}</span><b>{r.t}</b><span>{r.s}</span></div>
              ))}
            </div>
            <i className="slab" data-rule />
          </div>
        ))}
      </div>
    </Panel>
  )
}

/* ---------- 03 Education ---------- */
function Education({ room }: { room: Room }) {
  return (
    <Panel room={room}>
      <div className="cards">
        {education.map((e, i) => (
          <article key={e.title} className="card" data-fade>
            <span className="mono no">Shelf {String.fromCharCode(65 + i)} · {e.when}</span>
            <b>{e.title}</b>
            <span>{e.where}</span>
            <p>{e.note}</p>
          </article>
        ))}
      </div>
      <h3 className="notes-h mono" data-fade>Certificates</h3>
      <ul className="plain" data-fade>{['Google Data Analytics (Professional)', 'Red Hat Linux Fundamentals', 'Cisco Networking Essentials'].map((c) => <li key={c}>{c}</li>)}</ul>
    </Panel>
  )
}

/* ---------- 04 About ---------- */
function About({ room }: { room: Room }) {
  const callouts = [
    ['01', 'Studying', 'B.Tech CSE · Karunya · 2024–28'],
    ['02', 'Based in', subject.location],
    ['03', 'Works across', 'Interface design → front-end code'],
    ['04', 'Off duty', 'University basketball team'],
    ['05', 'Status', 'Open to internships'],
  ]
  return (
    <Panel room={room}>
      <ol className="callouts">
        {callouts.map(([n, k, v]) => (
          <li key={n} data-fade><span className="bubble">{n}</span><i className="leader" data-rule /><span className="k mono">{k}</span><span className="v">{v}</span></li>
        ))}
      </ol>
      <div className="notes">
        <h3 className="notes-h mono" data-fade>General notes</h3>
        <p data-fade>1. {subject.role}</p>
        <p data-fade>2. I design interfaces and then build them, so nothing gets lost in the handoff. [Placeholder: a line in your own words.]</p>
        <p data-fade>3. [Placeholder] What you care about, what you are looking for next.</p>
      </div>
    </Panel>
  )
}

/* ---------- 05 Skills ---------- */
function Skills({ room }: { room: Room }) {
  const rows = skills.map((s) => ({ s, used: cases.filter((c) => c.tags.includes(s)) })).sort((a, b) => b.used.length - a.used.length)
  const max = Math.max(1, ...rows.map((r) => r.used.length))
  return (
    <Panel room={room}>
      <div className="table" role="table" aria-label="Skills">
        <div className="tr head mono" role="row"><span>Mark</span><span>Material</span><span>Used in</span><span>Qty</span></div>
        {rows.map((r, i) => (
          <div key={r.s} className="tr" role="row" data-fade>
            <span className="mono">S-{String(i + 1).padStart(2, '0')}</span>
            <b>{r.s}</b>
            <span className="c">{r.used.map((u) => u.title).join(', ') || '[Placeholder]'}</span>
            <span className="qty"><i style={{ width: `${(Math.max(1, r.used.length) / max) * 100}%` }} data-rule /><em className="mono">{r.used.length}</em></span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

/* ---------- 06 Hackathons ---------- */
function Hackathons({ room }: { room: Room }) {
  return (
    <Panel room={room}>
      <div className="cards">
        {wins.map((w, i) => (
          <article key={w.title} className="card win" data-fade>
            <span className="mono no">Rev {String.fromCharCode(65 + i)} · 2025</span>
            <b>{w.title}</b>
            <span>{w.sub}</span>
            <p>{w.note}</p>
            <span className="stamp" aria-hidden>Approved</span>
          </article>
        ))}
      </div>
    </Panel>
  )
}

/* ---------- 07 Student organizations ---------- */
function Organizations({ room }: { room: Room }) {
  return (
    <Panel room={room}>
      <div className="cards">
        {leadership.map((l) => (
          <article key={l.title} className="card" data-fade>
            <span className="mono no">{l.when}</span>
            <b>{l.title}</b>
            <span>{l.org}</span>
            <p>{l.note}</p>
          </article>
        ))}
      </div>
    </Panel>
  )
}

/* ---------- 08 Contact ---------- */
function Contact({ room }: { room: Room }) {
  return (
    <Panel room={room} title="Issued for hire." lede="Internships, projects, or a conversation. The door is open.">
      <a className="email" href={`mailto:${subject.email}`} data-fade>{subject.email} <span>↗</span></a>
      <div className="row" data-fade>
        <a className="btn" href={subject.resume} target="_blank" rel="noreferrer">Download résumé ↓</a>
        <a className="btn ghost" href={subject.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
        <a className="btn ghost" href={subject.github} target="_blank" rel="noreferrer">GitHub ↗</a>
      </div>
      <span className="stamp big" aria-hidden>For construction</span>
    </Panel>
  )
}

export function RoomPage({ room, sub }: { room: Room; sub?: string }) {
  switch (room.id) {
    case 'projects': return sub ? <ProjectDetail room={room} id={sub} key={sub} /> : <Projects room={room} />
    case 'experience': return <Experience room={room} />
    case 'education': return <Education room={room} />
    case 'about': return <About room={room} />
    case 'skills': return <Skills room={room} />
    case 'hackathons': return <Hackathons room={room} />
    case 'organizations': return <Organizations room={room} />
    case 'contact': return <Contact room={room} />
  }
}
