import { create } from 'zustand'
import { room, type RoomId } from './rooms'

const clean = (p: string) => p.replace(/\/+$/, '') || '/'

type Site = { path: string; rise: number; hover: RoomId | null }
export const useSite = create<Site>(() => ({ path: clean(location.pathname), rise: 0, hover: null }))

// non-reactive values the render loops read every frame
export const live = { panel: 0, az: 0, yaw: 0, mx: 0, my: 0, cx: -9999, cy: -9999, moved: 0, vox: 0 }

export function go(path: string) {
  if (path === useSite.getState().path) return
  history.pushState(null, '', path)
  live.panel = 0
  useSite.setState({ path, hover: null })
}
window.addEventListener('popstate', () => useSite.setState({ path: clean(location.pathname) }))
window.addEventListener('pointermove', (e) => {
  live.mx = (e.clientX / window.innerWidth) * 2 - 1
  live.my = (e.clientY / window.innerHeight) * 2 - 1
  live.cx = e.clientX; live.cy = e.clientY
  live.moved = performance.now()
})

export const parse = (path: string) => {
  const [, a, b] = path.split('/')
  return { room: room(a), sub: b }
}
