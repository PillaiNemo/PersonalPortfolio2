// The floor plan. Units are metres; x runs east, z runs south. Rooms are rectangles from their
// north-west corner, `door` lists the walls that have a doorway, `kit` is the furniture.
export type RoomId = 'projects' | 'experience' | 'education' | 'about' | 'skills' | 'hackathons' | 'organizations' | 'contact'
type Kit = { k: 'box' | 'cyl'; x: number; z: number; w?: number; d?: number; r?: number; h: number; y?: number }
export type Room = { id: RoomId; no: string; name: string; use: string; lede: string; x: number; z: number; w: number; d: number; door: string; kit: Kit[] }

const desk = (x: number): Kit[] => [{ k: 'box', x, z: 1.2, w: 2.2, d: 0.9, h: 0.75 }, { k: 'box', x, z: 1.0, w: 0.95, d: 0.08, h: 0.5, y: 0.75 }]
const ring = (cx: number, cz: number, rad: number, n: number): Kit[] =>
  Array.from({ length: n }, (_, i) => ({ k: 'box' as const, x: cx + Math.cos((i / n) * Math.PI * 2) * rad, z: cz + Math.sin((i / n) * Math.PI * 2) * rad, w: 0.5, d: 0.5, h: 0.45 }))

export const ROOMS: Room[] = [
  { id: 'projects', no: '01', name: 'Projects', use: 'Studio', lede: 'Three things I designed and built. Open one to take it apart.', x: -12, z: -7, w: 9, d: 6, door: 's',
    kit: [...desk(1.7), ...desk(4.5), ...desk(7.3), { k: 'box', x: 4.5, z: 3.7, w: 3.4, d: 1.4, h: 0.75 }, { k: 'box', x: 0.12, z: 3.2, w: 0.06, d: 2.2, h: 1.2, y: 0.9 }] },
  { id: 'experience', no: '02', name: 'Experience', use: 'Offices', lede: 'Where I have worked, one floor per year.', x: -3, z: -7, w: 8, d: 6, door: 's',
    kit: [{ k: 'box', x: 4, z: 2.8, w: 4.2, d: 1.4, h: 0.75 }, ...[2.6, 4, 5.4].flatMap((x) => [{ k: 'box' as const, x, z: 1.65, w: 0.5, d: 0.5, h: 0.45 }, { k: 'box' as const, x, z: 3.95, w: 0.5, d: 0.5, h: 0.45 }]), { k: 'box', x: 4, z: 0.12, w: 2.6, d: 0.06, h: 1.3, y: 1 }] },
  { id: 'education', no: '03', name: 'Education', use: 'Library', lede: 'What I am studying, and where.', x: 5, z: -7, w: 7, d: 6, door: 's',
    kit: [{ k: 'box', x: 3.5, z: 0.35, w: 6.2, d: 0.5, h: 2.2 }, { k: 'box', x: 0.35, z: 2.6, w: 0.5, d: 3.6, h: 2.2 }, { k: 'box', x: 4.4, z: 3, w: 2.2, d: 1.1, h: 0.75 }, { k: 'cyl', x: 6.2, z: 5.2, r: 0.3, h: 1.5 }] },
  { id: 'about', no: '04', name: 'About', use: 'Lobby', lede: 'Who I am, in a few lines.', x: -12, z: 1, w: 6, d: 6, door: 'n',
    kit: [{ k: 'box', x: 3, z: 3.9, w: 3.4, d: 2.6, h: 0.02 }, { k: 'box', x: 3, z: 4.75, w: 2.6, d: 0.9, h: 0.45 }, { k: 'box', x: 3, z: 5.15, w: 2.6, d: 0.2, h: 0.85 }, { k: 'cyl', x: 3, z: 3.4, r: 0.55, h: 0.4 }, { k: 'box', x: 5, z: 3.4, w: 0.9, d: 0.9, h: 0.45 }, { k: 'cyl', x: 0.7, z: 5.3, r: 0.3, h: 1.3 }] },
  { id: 'skills', no: '05', name: 'Skills', use: 'Workshop', lede: 'What I build with, and how often.', x: -6, z: 1, w: 6, d: 6, door: 'n',
    kit: [{ k: 'box', x: 3, z: 5.2, w: 3.6, d: 0.9, h: 0.9 }, { k: 'box', x: 0.8, z: 4.9, w: 0.7, d: 0.7, h: 0.7 }, { k: 'box', x: 0.8, z: 4.9, w: 0.7, d: 0.7, h: 0.7, y: 0.7 }, { k: 'box', x: 1.6, z: 5.2, w: 0.7, d: 0.7, h: 0.7 }, { k: 'box', x: 5.6, z: 3.2, w: 0.5, d: 3.2, h: 1.8 }] },
  { id: 'hackathons', no: '06', name: 'Hackathons', use: 'Lab', lede: 'Twenty-four hours, a team, and a deadline.', x: 0, z: 1, w: 6, d: 6, door: 'n',
    kit: [{ k: 'cyl', x: 3, z: 3.4, r: 0.45, h: 1 }, { k: 'cyl', x: 3, z: 3.4, r: 0.2, h: 0.45, y: 1 }, { k: 'box', x: 1.3, z: 5.2, w: 2, d: 0.8, h: 0.9 }, { k: 'box', x: 4.7, z: 5.2, w: 2, d: 0.8, h: 0.9 }] },
  { id: 'organizations', no: '07', name: 'Student organizations', use: 'Commons', lede: 'The teams I help run on campus.', x: 6, z: 1, w: 6, d: 6, door: 'n',
    kit: [{ k: 'cyl', x: 3, z: 3.5, r: 1.1, h: 0.75 }, ...ring(3, 3.5, 1.65, 6)] },
  { id: 'contact', no: '08', name: 'Contact', use: 'Entrance', lede: 'The way in, and the way to reach me.', x: 12, z: -1.6, w: 3.4, d: 3.2, door: 'we',
    kit: [{ k: 'box', x: 1.1, z: 1.6, w: 0.6, d: 1.9, h: 1.05 }] },
]

export const PLAN = { x0: -12, x1: 15.4, z0: -7, z1: 7, cx: 1.7 } // overall bounds; cx recentres the building
export const room = (id: string | undefined) => ROOMS.find((r) => r.id === id)
