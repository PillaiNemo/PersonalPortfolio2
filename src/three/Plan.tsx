import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { C, narrow, reduced } from '../tokens'
import { PLAN, ROOMS, type Room } from '../rooms'
import { go, live, parse, useSite } from '../route'

const H = 2.3 // wall height, metres
const T = 0.2 // wall thickness
const ink = new THREE.Color(C.ink)
const accent = new THREE.Color(C.accent)
const paperC = new THREE.Color(C.paper)
const pocheC = new THREE.Color(C.poche)
const FILL = new THREE.MeshBasicMaterial({ color: C.paper, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
const POCHE = new THREE.MeshBasicMaterial({ color: C.poche, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
// wall boxes use [FILL, FILL, poche, FILL, FILL, FILL]: the top face (the cut) is drawn solid

type Seg = [number, number, number, number]

// walls of one room, with a 1.5 m gap wherever it has a door
function wallsOf(r: Room): Seg[] {
  const x0 = r.x, z0 = r.z, x1 = r.x + r.w, z1 = r.z + r.d
  const sides: Record<string, Seg> = { n: [x0, z0, x1, z0], s: [x0, z1, x1, z1], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] }
  const out: Seg[] = []
  for (const k of 'nswe') {
    const [a, b, c, d] = sides[k]
    if (!r.door.includes(k)) { out.push([a, b, c, d]); continue }
    const mx = (a + c) / 2, mz = (b + d) / 2
    if (a === c) out.push([a, b, a, mz - 0.75], [a, mz + 0.75, a, d])
    else out.push([a, b, mx - 0.75, b], [mx + 0.75, b, c, b])
  }
  return out
}

// door swing: a quarter arc on the floor plus the open leaf
function doorsOf(r: Room): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  const cx = r.x + r.w / 2, cz = r.z + r.d / 2
  for (const k of r.door) {
    const hor = k === 'n' || k === 's'
    const wx = k === 'w' ? r.x : k === 'e' ? r.x + r.w : cx
    const wz = k === 'n' ? r.z : k === 's' ? r.z + r.d : cz
    const into = k === 'n' || k === 'w' ? 1 : -1 // swing into the room
    const hx = hor ? wx - 0.75 : wx, hz = hor ? wz : wz - 0.75
    let prev: THREE.Vector3 | null = null
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI / 2
      const p = hor ? new THREE.Vector3(hx + 1.5 * Math.cos(a), 0.02, hz + into * 1.5 * Math.sin(a)) : new THREE.Vector3(hx + into * 1.5 * Math.sin(a), 0.02, hz + 1.5 * Math.cos(a))
      if (prev) pts.push(prev, p)
      prev = p
    }
    pts.push(new THREE.Vector3(hx, 0.02, hz), hor ? new THREE.Vector3(hx, 0.02, hz + into * 1.5) : new THREE.Vector3(hx + into * 1.5, 0.02, hz))
  }
  return pts
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1)
const boxEdges = new THREE.EdgesGeometry(boxGeo)
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 40)
const cylEdges = new THREE.EdgesGeometry(cylGeo, 30)

// diagonal hatch that fills a room's floor when it's hovered or open
const hatchVert = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const hatchFrag = `uniform float uOn; uniform float uT; uniform vec3 uC; varying vec3 vW;
void main(){ float s = fract((vW.x + vW.z) * 1.6 - uT * .25); float l = smoothstep(.0,.06,s) * (1. - smoothstep(.1,.16,s));
gl_FragColor = vec4(uC, (l * .5 + .07) * uOn); }`

type RoomRefs = { line: THREE.LineBasicMaterial; hatch: THREE.ShaderMaterial; poche: THREE.MeshBasicMaterial; walls: THREE.Material[]; label: HTMLDivElement | null }

function RoomBlock({ r, refs }: { r: Room; refs: RoomRefs }) {
  const segs = useMemo(() => wallsOf(r), [r])
  const doors = useMemo(() => new THREE.BufferGeometry().setFromPoints(doorsOf(r)), [r])
  const hover = (on: boolean) => {
    useSite.setState({ hover: on ? r.id : null })
    document.body.style.cursor = on ? 'pointer' : ''
  }
  return (
    <group>
      {/* clickable floor */}
      <mesh position={[r.x + r.w / 2, 0.01, r.z + r.d / 2]} rotation-x={-Math.PI / 2} material={refs.hatch}
        onPointerOver={(e) => { e.stopPropagation(); hover(true) }} onPointerOut={() => hover(false)}
        onClick={(e) => { e.stopPropagation(); go('/' + r.id) }}>
        <planeGeometry args={[r.w - T, r.d - T]} />
      </mesh>
      <lineSegments geometry={doors} material={refs.line} />
      {/* walls: drawn at full height, scaled by the rise */}
      <group name="walls">
        {segs.map(([a, b, c, d], i) => {
          const len = Math.hypot(c - a, d - b) + T
          return (
            <group key={i} position={[(a + c) / 2, H / 2, (b + d) / 2]} rotation-y={a === c ? Math.PI / 2 : 0} scale={[len, H, T]}>
              <mesh geometry={boxGeo} material={refs.walls} />
              <lineSegments geometry={boxEdges} material={refs.line} />
            </group>
          )
        })}
      </group>
      <group name="kit">
        {r.kit.map((k, i) => {
          const y = (k.y ?? 0) + k.h / 2
          const pos: [number, number, number] = [r.x + k.x, y, r.z + k.z]
          return k.k === 'box' ? (
            <group key={i} position={pos} scale={[k.w!, k.h, k.d!]}>
              <mesh geometry={boxGeo} material={FILL} />
              <lineSegments geometry={boxEdges} material={refs.line} />
            </group>
          ) : (
            <group key={i} position={pos} scale={[k.r!, k.h, k.r!]}>
              <mesh geometry={cylGeo} material={FILL} />
              <lineSegments geometry={cylEdges} material={refs.line} />
            </group>
          )
        })}
      </group>
      <group name="label" position={[r.x + r.w / 2, 0, r.z + r.d / 2]}>
        <Html center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="room-label" ref={(el) => { refs.label = el }}>
            <span className="no">{r.no}</span>
            <b>{r.name}</b>
            <span className="use">{r.use} · {Math.round(r.w * r.d)} m²</span>
          </div>
        </Html>
      </group>
    </group>
  )
}

// overall dimension strings along the north and west sides
function Dimensions({ mat }: { mat: THREE.LineBasicMaterial }) {
  const { geo, labels } = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const labels: { p: [number, number, number]; t: string }[] = []
    const xs = [-12, -3, 5, 12, 15.4], zN = -8.6
    pts.push(new THREE.Vector3(xs[0], 0, zN), new THREE.Vector3(xs[xs.length - 1], 0, zN))
    xs.forEach((x, i) => {
      pts.push(new THREE.Vector3(x - 0.18, 0, zN + 0.18), new THREE.Vector3(x + 0.18, 0, zN - 0.18), new THREE.Vector3(x, 0, zN - 0.35), new THREE.Vector3(x, 0, -7.4))
      if (i) labels.push({ p: [(x + xs[i - 1]) / 2, 0, zN - 0.5], t: Math.round((x - xs[i - 1]) * 1000).toLocaleString('en').replace(',', ' ') })
    })
    const zs = [-7, -1, 1, 7], xW = -13.6
    pts.push(new THREE.Vector3(xW, 0, zs[0]), new THREE.Vector3(xW, 0, zs[zs.length - 1]))
    zs.forEach((z, i) => {
      pts.push(new THREE.Vector3(xW - 0.18, 0, z + 0.18), new THREE.Vector3(xW + 0.18, 0, z - 0.18), new THREE.Vector3(xW - 0.35, 0, z), new THREE.Vector3(-12.4, 0, z))
      if (i) labels.push({ p: [xW - 0.6, 0, (z + zs[i - 1]) / 2], t: Math.round((z - zs[i - 1]) * 1000).toLocaleString('en').replace(',', ' ') })
    })
    return { geo: new THREE.BufferGeometry().setFromPoints(pts), labels }
  }, [])
  return (
    <group>
      <lineSegments geometry={geo} material={mat} />
      {labels.map((l) => (
        <Html key={l.t + l.p.join()} position={l.p} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <span className="dim-label">{l.t}</span>
        </Html>
      ))}
    </group>
  )
}

function Building() {
  const { camera, size, gl, scene } = useThree()
  const refs = useMemo(() => Object.fromEntries(ROOMS.map((r) => {
    const poche = POCHE.clone()
    return [r.id, {
    line: new THREE.LineBasicMaterial({ color: C.ink, transparent: true }),
    poche, walls: [FILL, FILL, poche, FILL, FILL, FILL],
    hatch: new THREE.ShaderMaterial({ vertexShader: hatchVert, fragmentShader: hatchFrag, transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(C.accent) } } }),
    label: null,
  } as RoomRefs]})), [])
  const shell = useMemo(() => new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.55 }), [])
  const root = useRef<THREE.Group>(null)
  const sweepLine = useRef<THREE.LineSegments>(null)
  const st = useRef({ rise: 0, tx: 0, tz: 0, pol: 0.02, az: 0, dist: 60, ox: 0.16, oy: 0, sweep: reduced ? 99 : -16 })
  const corridor = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-12, 0, -1), new THREE.Vector3(-12, 0, 1)]), [])

  // draw the plan in with a sweeping cut plane on first load
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), -16), [])
  useEffect(() => { gl.clippingPlanes = [clip]; return () => { gl.clippingPlanes = [] } }, [gl, clip])

  useFrame((state, dt) => {
    const s = st.current
    const { path, rise, hover } = useSite.getState()
    const { room, sub } = parse(path)
    const k = 1 - Math.exp(-dt * 2.4)
    const t = state.clock.elapsedTime
    const nar = narrow()

    // walls rise with the home scroll, and are always up inside a room
    s.rise += ((room ? 1 : rise) - s.rise) * (1 - Math.exp(-dt * 4))
    const r = s.rise

    // load sweep
    if (s.sweep < 18) { s.sweep += dt * 14; clip.constant = s.sweep } else if (gl.clippingPlanes.length) gl.clippingPlanes = []
    if (sweepLine.current) { sweepLine.current.visible = s.sweep < 18; sweepLine.current.position.x = s.sweep + PLAN.cx }

    // camera target
    const vfov = (35 * Math.PI) / 180
    const aspect = size.width / size.height
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
    let tx = 0, tz = 0, pol = 0.02 + r * 0.86, az = -0.6 * r, ox = 0, oy = 0, W = 31, D = 19, fw = 1, fh = 0.8
    if (room) {
      tx = room.x + room.w / 2 - PLAN.cx; tz = room.z + room.d / 2
      pol = 0.92; az = -0.55 + live.panel * 0.9
      W = Math.max(room.w, room.d) * 1.35 + 3; D = W * 0.8
      if (nar) { oy = -0.27; fw = 0.92; fh = 0.36 } else { ox = sub ? 0.25 : 0.24; fw = 0.44; fh = 0.8 }
    } else if (nar) { oy = 0.3 * (1 - r) + 0.02 * r; fw = 0.82 + 0.1 * r; fh = 0.26 + 0.5 * r }
    else { const m = (a: number, b: number) => a + (b - a) * r; ox = m(0.1, 0.09); oy = m(0.2, 0.04); fw = m(0.42, 0.64); fh = m(0.4, 0.72) }
    az += live.mx * (room ? 0.22 : 0.1 + 0.12 * r)
    pol += live.my * (room ? 0.08 : 0.05 * r)
    const dist = Math.max(W / 2 / Math.tan(hfov / 2) / fw, D / 2 / Math.tan(vfov / 2) / fh)

    s.tx += (tx - s.tx) * k; s.tz += (tz - s.tz) * k
    s.pol += (pol - s.pol) * k; s.az += (az - s.az) * k
    s.dist += (dist - s.dist) * k; s.ox += (ox - s.ox) * k; s.oy += (oy - s.oy) * k
    const cam = camera as THREE.PerspectiveCamera
    cam.position.set(s.tx + s.dist * Math.sin(s.pol) * Math.sin(s.az), s.dist * Math.cos(s.pol), s.tz + s.dist * Math.sin(s.pol) * Math.cos(s.az))
    cam.lookAt(s.tx, 0, s.tz)
    cam.setViewOffset(size.width, size.height, -s.ox * size.width, -s.oy * size.height, size.width, size.height)
    cam.updateProjectionMatrix()
    live.az = s.az
    document.documentElement.style.setProperty('--rise', r.toFixed(3))
    const raised = r > 0.55 ? 'y' : 'n'
    if (document.documentElement.dataset.raised !== raised) document.documentElement.dataset.raised = raised

    // walls and furniture
    root.current?.traverse((o) => {
      if (o.name === 'walls') o.scale.y = Math.max(0.006, r)
      if (o.name === 'kit') o.scale.y = Math.max(0.006, Math.pow(Math.max(0, r - 0.15) / 0.85, 1.4))
      if (o.name === 'label') o.position.y = H * r + 0.4 * r
    })

    // per-room highlight and dimming
    for (const rm of ROOMS) {
      const m = refs[rm.id]
      const on = hover === rm.id || room?.id === rm.id
      const dim = room && room.id !== rm.id
      m.line.opacity += ((dim ? 0.2 : 1) - m.line.opacity) * k
      m.line.color.lerp(on ? accent : ink, k)
      m.poche.color.lerp(dim ? paperC : pocheC, k)
      m.hatch.uniforms.uOn.value += ((on ? 1 : 0) - m.hatch.uniforms.uOn.value) * (1 - Math.exp(-dt * 6))
      m.hatch.uniforms.uT.value = t
      if (m.label) { m.label.classList.toggle('on', on); m.label.classList.toggle('compact', !room && r < 0.45 && !on); m.label.style.opacity = String(dim ? 0 : room ? 1 : Math.min(1, 0.35 + r)) }
    }
    shell.opacity = room ? 0.18 : 0.55
  })

  useEffect(() => { scene.background = null }, [scene])

  return (
    <group ref={root} position-x={-PLAN.cx}>
      {ROOMS.map((r) => <RoomBlock key={r.id} r={r} refs={refs[r.id]} />)}
      <lineSegments geometry={corridor} material={shell} />
      <Dimensions mat={shell} />
      <lineSegments ref={sweepLine} position-x={0}>
        <bufferGeometry attach="geometry" onUpdate={(g) => g.setFromPoints([new THREE.Vector3(0, 0.05, -10), new THREE.Vector3(0, 0.05, 10)])} />
        <lineBasicMaterial color={C.accent} />
      </lineSegments>
      <gridHelper args={[90, 90, C.faint, C.faint]} position={[PLAN.cx, -0.02, 0]} material-transparent material-opacity={0.35} />
    </group>
  )
}

export function PlanCanvas() {
  return (
    <div className="plan-canvas">
      <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 35, near: 0.5, far: 400, position: [0, 60, 1] }}>
        <Building />
      </Canvas>
    </div>
  )
}
