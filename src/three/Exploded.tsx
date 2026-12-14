import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { C, reduced } from '../tokens'

export type Layer = { k: 'slab' | 'grid' | 'cards' | 'node' | 'cyl'; t: string; d: string }

// one solid part drawn as a technical line drawing: paper-coloured fill hides the lines behind it
function Part({ geo, ink, paper, position, rotation }: { geo: THREE.BufferGeometry; ink: THREE.Color; paper: THREE.Color; position?: [number, number, number]; rotation?: [number, number, number] }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, 25), [geo])
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geo}>
        <meshBasicMaterial color={paper} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={ink} />
      </lineSegments>
    </group>
  )
}

const G = {
  slab: new THREE.BoxGeometry(3.4, 0.16, 2.4),
  thin: new THREE.BoxGeometry(3.4, 0.06, 2.4),
  cell: new THREE.BoxGeometry(0.82, 0.2, 0.62),
  card: new THREE.BoxGeometry(2.1, 0.05, 1.45),
  node: new THREE.BoxGeometry(0.42, 0.42, 0.42),
  cyl: new THREE.CylinderGeometry(1.05, 1.05, 0.7, 48),
  ring: new THREE.CylinderGeometry(1.06, 1.06, 0.01, 48),
}

function Shape({ k, ink, paper }: { k: Layer['k']; ink: THREE.Color; paper: THREE.Color }) {
  if (k === 'slab') return (
    <group>
      <Part geo={G.slab} ink={ink} paper={paper} />
      {/* a ruled top so the slab reads as a surface with structure */}
      {[-1.1, -0.55, 0, 0.55, 1.1].map((x) => (
        <lineSegments key={x} position={[x, 0.081, 0]}>
          <bufferGeometry attach="geometry" onUpdate={(g) => g.setFromPoints([new THREE.Vector3(0, 0, -1.2), new THREE.Vector3(0, 0, 1.2)])} />
          <lineBasicMaterial color={ink} transparent opacity={0.35} />
        </lineSegments>
      ))}
    </group>
  )
  if (k === 'grid') return (
    <group>
      <Part geo={G.thin} ink={ink} paper={paper} />
      {[-1.05, 0, 1.05].flatMap((x) => [-0.5, 0.5].map((z) => (
        <Part key={`${x}${z}`} geo={G.cell} ink={ink} paper={paper} position={[x, 0.13, z]} />
      )))}
    </group>
  )
  if (k === 'cards') return (
    <group>
      {[0, 1, 2].map((i) => <Part key={i} geo={G.card} ink={ink} paper={paper} position={[-0.45 + i * 0.45, i * 0.09, -0.3 + i * 0.3]} />)}
    </group>
  )
  if (k === 'node') {
    const pts: [number, number, number][] = [[-1.2, 0, -0.7], [1.1, 0, -0.8], [-0.9, 0, 0.8], [1.2, 0, 0.7], [0, 0.1, 0]]
    return (
      <group>
        <Part geo={G.thin} ink={ink} paper={paper} position={[0, -0.25, 0]} />
        {pts.map((p, i) => <Part key={i} geo={G.node} ink={ink} paper={paper} position={p} />)}
        <lineSegments>
          <bufferGeometry attach="geometry" onUpdate={(g) => g.setFromPoints(pts.slice(0, 4).flatMap((p) => [new THREE.Vector3(...p), new THREE.Vector3(...pts[4])]))} />
          <lineBasicMaterial color={ink} />
        </lineSegments>
      </group>
    )
  }
  return (
    <group>
      <Part geo={G.cyl} ink={ink} paper={paper} />
      {[-0.12, 0.12].map((y) => (
        <lineSegments key={y} position={[0, y, 0]}>
          <edgesGeometry attach="geometry" args={[G.ring]} />
          <lineBasicMaterial color={ink} />
        </lineSegments>
      ))}
    </group>
  )
}

function Stack({ layers, progress, active, setActive }: { layers: Layer[]; progress: { p: number }; active: number; setActive: (i: number) => void }) {
  const colors = useMemo(() => ({ ink: new THREE.Color(C.ink), paper: new THREE.Color(C.paper), accent: new THREE.Color(C.accent) }), [])
  const groups = useRef<(THREE.Group | null)[]>([])
  const guides = useRef<THREE.LineSegments>(null)
  const p = useRef(0)
  const { camera, size } = useThree()
  const n = layers.length
  useFrame((_, dt) => {
    const target = reduced ? 1 : progress.p
    p.current += (target - p.current) * Math.min(1, dt * 5)
    const gap = 0.42 + p.current * 1.25
    const h = (n - 1) * gap
    groups.current.forEach((g, i) => { if (g) g.position.y = h / 2 - i * gap })
    // dashed alignment guides running through every layer
    if (guides.current) {
      const pos: number[] = []
      for (const [x, z] of [[-1.7, -1.2], [1.7, -1.2], [-1.7, 1.2], [1.7, 1.2]]) pos.push(x, h / 2 + 0.6, z, x, -h / 2 - 0.6, z)
      guides.current.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      guides.current.computeLineDistances()
    }
    const cam = camera as THREE.OrthographicCamera
    const want = Math.min(size.width / 7.2, size.height / (h + 3.4))
    cam.zoom += (want - cam.zoom) * Math.min(1, dt * 6)
    cam.updateProjectionMatrix()
  })
  return (
    <group>
      <lineSegments ref={guides}>
        <bufferGeometry />
        <lineDashedMaterial color={colors.ink} dashSize={0.08} gapSize={0.08} transparent opacity={0.45} />
      </lineSegments>
      {layers.map((l, i) => {
        const on = i === active
        return (
          <group key={l.t} ref={(el) => { groups.current[i] = el }}
            onClick={(e) => { e.stopPropagation(); setActive(i) }}
            onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { document.body.style.cursor = '' }}>
            <Shape k={l.k} ink={on ? colors.accent : colors.ink} paper={colors.paper} />
            <Html position={[1.9, 0, 1.2]} zIndexRange={[4, 0]} className="layer-tag-wrap">
              <button className={`layer-tag ${on ? 'on' : ''}`} onClick={() => setActive(i)}>
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>{l.t}
              </button>
            </Html>
          </group>
        )
      })}
    </group>
  )
}

export function Exploded({ layers, progress, active, setActive }: { layers: Layer[]; progress: { p: number }; active: number; setActive: (i: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  const fine = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '200px' })
    if (wrap.current) io.observe(wrap.current)
    return () => io.disconnect()
  }, [])
  return (
    <div className="diagram" ref={wrap}>
      <Canvas orthographic frameloop={live ? 'always' : 'never'} dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ position: [7, 5.2, 7], zoom: 60, near: -100, far: 100 }}>
        <Stack layers={layers} progress={progress} active={active} setActive={setActive} />
        <OrbitControls enableZoom={false} enablePan={false} enableRotate={fine} autoRotate={!reduced} autoRotateSpeed={0.5} minPolarAngle={0.55} maxPolarAngle={1.3} enableDamping />
      </Canvas>
    </div>
  )
}
