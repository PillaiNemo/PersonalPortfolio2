import { useEffect } from 'react'
import { PlanCanvas } from './three/Plan'
import { Chrome } from './ui/Chrome'
import { Home } from './pages/Home'
import { RoomPage } from './pages/Rooms'
import { go, parse, useSite } from './route'
import { subject } from './content'

// On the floor plan, scrolling doesn't move the page: it raises the drawing into 3D.
function useRise() {
  useEffect(() => {
    const add = (d: number) => {
      if (parse(useSite.getState().path).room) return
      useSite.setState((s) => ({ rise: Math.min(1, Math.max(0, s.rise + d)) }))
    }
    const onWheel = (e: WheelEvent) => add(e.deltaY * 0.0011)
    let ty = 0
    const onTS = (e: TouchEvent) => { ty = e.touches[0].clientY }
    const onTM = (e: TouchEvent) => { const y = e.touches[0].clientY; add((ty - y) * 0.004); ty = y }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { const { room, sub } = parse(useSite.getState().path); if (room) go(sub ? '/' + room.id : '/') }
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) add(0.25)
      if (['ArrowUp', 'PageUp'].includes(e.key)) add(-0.25)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTS, { passive: true })
    window.addEventListener('touchmove', onTM, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('wheel', onWheel); window.removeEventListener('touchstart', onTS); window.removeEventListener('touchmove', onTM); window.removeEventListener('keydown', onKey) }
  }, [])
}

export default function App() {
  useRise()
  const path = useSite((s) => s.path)
  const { room, sub } = parse(path)
  useEffect(() => {
    document.title = room ? `${sub ? sub : room.name} — ${subject.name}` : `${subject.name} — Portfolio`
    document.documentElement.dataset.view = room ? (sub ? 'detail' : 'room') : 'home'
  }, [room, sub])
  return (
    <>
      <PlanCanvas />
      <main>
        {room ? <RoomPage key={room.id} room={room} sub={sub} /> : <Home />}
      </main>
      <Chrome />
    </>
  )
}
