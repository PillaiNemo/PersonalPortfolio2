import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import * as THREE from 'three'
import { C, reduced } from '../tokens'
import { live, useSite } from '../route'

// A girl's head and shoulders, built from maths rather than a model, then turned into thousands of
// small 3D pixels. They fly in and lock together, and the cursor pushes them aside as it passes.

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const g = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s))
const smax = (a: number, b: number, k: number) => { const h = clamp(0.5 + 0.5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h) }
const ell = (th: number, rx: number, rz: number, n = 2) => {
  const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th))
  return 1 / Math.pow(Math.pow(c / rz, n) + Math.pow(s / rx, n), 1 / n)
}

const HEAD = { y0: -0.24, y1: 0.96 }
function headBase(th: number, y: number) {
  const t = (y - 0.36) / 0.6
  if (Math.abs(t) >= 1) return 0
  const b = Math.sqrt(1 - t * t), jaw = sm(0.2, -0.22, y)
  let rx = 0.4 * b * (1 - 0.32 * jaw), rz = 0.47 * b * (1 - 0.08 * jaw)
  if (Math.cos(th) < 0) rz *= 1.06
  return ell(th, rx, rz)
}
function head(th: number, y: number) {
  let r = headBase(th, y)
  if (r <= 0) return 0
  const a = Math.abs(th)
  let nose = 0
  if (y > 0.19 && y < 0.45) nose = y > 0.24 ? 0.1 * (0.45 - y) / 0.21 : 0.1 * (y - 0.19) / 0.05
  r += nose * g(th, 0.11)
  r -= 0.035 * g(a - 0.36, 0.11) * g(y - 0.4, 0.035) // eye sockets
  r += 0.018 * g(a - 0.34, 0.22) * g(y - 0.47, 0.03) // brow
  r += 0.026 * g(th, 0.22) * g(y - 0.125, 0.02) + 0.024 * g(th, 0.19) * g(y - 0.065, 0.018) - 0.01 * g(th, 0.28) * g(y - 0.095, 0.009) // lips
  r += 0.03 * g(th, 0.3) * g(y + 0.08, 0.045) // chin
  r += 0.022 * g(a - 0.68, 0.3) * g(y - 0.26, 0.09) // cheeks
  r += 0.05 * g(a - Math.PI / 2, 0.13) * g(y - 0.33, 0.06) // ears
  return r
}
const shear = (y: number) => 0.2 * sm(0.25, -0.24, y) // the jaw sits forward of the neck

const BODY = { y0: -1.32, y1: 0.12 }
function body(th: number, y: number) {
  const neck = y < 0.12 ? ell(th, 0.15 + 0.05 * sm(-0.42, -0.7, y), 0.17) : 0
  if (y > -0.45) return neck
  const rx = 0.17 + 0.68 * sm(-0.44, -1.0, y), rz = 0.19 + 0.14 * sm(-0.46, -1.0, y)
  return smax(neck, ell(th, rx, rz, 2.2), 0.06)
}

const HAIR = { y0: -0.98, y1: 1.0 }
const hairEnd = (th: number) => -0.93 + 0.05 * Math.sin(th * 13) + 0.03 * Math.sin(th * 5 + 1)
function hairline(th: number) {
  const a = Math.abs(th)
  const side = 0.03 * Math.sin(th * 1.6) // a little side sweep
  if (a < 1.1) return 0.68 - 0.22 * sm(0, 1.1, a) + side
  return 0.46 + (hairEnd(th) - 0.46) * sm(1.1, 1.5, a)
}
function hair(th: number, y: number) {
  if (y >= 0.36) return headBase(th, y) * 1.04 + 0.03
  const hang = headBase(th, 0.36) * 1.04 + 0.03 - 0.05 * sm(0.3, -0.2, y) + 0.14 * sm(-0.35, -0.95, y)
  return Math.max(hang, body(th, y) + 0.045)
}


/* ---------- voxelise ---------- */
const V = 0.028 // pixel size
const mask = (th: number, y: number) => y >= hairline(th) && y <= 0.995
const COL = {
  skin: new THREE.Color(C.ink),
  hair: new THREE.Color('#163f8c'),
  top: new THREE.Color('#5d86d2'),
  dark: new THREE.Color('#0b2556'),
  lips: new THREE.Color('#7f9fe0'),
}

// what material a point belongs to: 0 outside, 1 skin, 2 body, 3 hair
function kind(x: number, y: number, z: number) {
  if (y > HEAD.y0 && y < HEAD.y1) {
    const zh = z - shear(y)
    if (Math.hypot(x, zh) < head(Math.atan2(x, zh), y)) return 1
  }
  if (y > BODY.y0 && y < BODY.y1) {
    const zb = z + 0.03
    if (Math.hypot(x, zb) < body(Math.atan2(x, zb), y)) return 2
  }
  if (y > HAIR.y0 && y < HAIR.y1) {
    const th = Math.atan2(x, z)
    if (mask(th, y) && Math.hypot(x, z) < hair(th, y)) return 3
  }
  return 0
}

// eyes, brows and lips are painted onto the face pixels
function paint(x: number, y: number, z: number): THREE.Color {
  const zh = z - shear(y)
  if (zh <= 0) return COL.skin
  const th = Math.atan2(x, zh)
  for (const c of [-0.36, 0.36]) {
    if (((th - c) / 0.13) ** 2 + ((y - 0.4) / 0.032) ** 2 < 1) return COL.dark
    const u = (th - c * 1.04) / 0.16
    if (Math.abs(u) < 1 && Math.abs(y - (0.476 + 0.014 * (1 - u * u))) < 0.015) return COL.dark
  }
  if ((th / 0.18) ** 2 + ((y - 0.094) / 0.032) ** 2 < 1) return Math.abs(y - 0.094) < 0.009 ? COL.dark : COL.lips
  return COL.skin
}

function voxelise() {
  const x0 = -1.0, x1 = 1.0, y0 = -1.3, y1 = 1.02, z0 = -0.62, z1 = 0.72
  const nx = Math.ceil((x1 - x0) / V), ny = Math.ceil((y1 - y0) / V), nz = Math.ceil((z1 - z0) / V)
  const grid = new Uint8Array(nx * ny * nz)
  const at = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : grid[(j * nz + k) * nx + i])
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++)
    grid[(j * nz + k) * nx + i] = kind(x0 + (i + 0.5) * V, y0 + (j + 0.5) * V, z0 + (k + 0.5) * V)
  const home: number[] = [], col: number[] = [], rnd: number[] = [], lit: number[] = []
  const v = new THREE.Vector3()
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const kd = at(i, j, k)
    if (!kd) continue
    // keep only the outer shell: pixels with an empty neighbour
    if (at(i + 1, j, k) && at(i - 1, j, k) && at(i, j + 1, k) && at(i, j - 1, k) && at(i, j, k + 1) && at(i, j, k - 1)) continue
    const x = x0 + (i + 0.5) * V, y = y0 + (j + 0.5) * V, z = z0 + (k + 0.5) * V
    let c = kd === 3 ? COL.hair : kd === 1 ? paint(x, y, z) : COL.top
    if (kd === 2) { // a scoop neckline: skin above it
      const th = Math.abs(Math.atan2(x, z + 0.03))
      if (y > -0.56 || (th < 0.75 && y > -0.74 + 0.22 * th)) c = COL.skin
    }
    const shade = 0.92 + Math.random() * 0.1
    home.push(x, y, z)
    lit.push(kd === 3 ? 1 : 0) // hair is drawn as pale outlines on dark pixels
    col.push(c.r * shade, c.g * shade, c.b * shade)
    v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize()
    rnd.push(v.x, v.y, v.z, Math.random())
  }
  return { home: new Float32Array(home), col: new Float32Array(col), rnd: new Float32Array(rnd), lit: new Float32Array(lit), n: home.length / 3 }
}

const vert = /* glsl */ `
attribute vec3 aHome; attribute vec3 aCol; attribute vec4 aRand; attribute float aLit;
uniform float uT; uniform float uTime; uniform float uSize; uniform float uOn;
uniform vec3 uRo; uniform vec3 uRd;
varying vec3 vCol; varying vec2 vUv; varying float vHeat; varying vec3 vN; varying float vLit;
mat3 rot(vec3 a, float t) {
  a = normalize(a); float s = sin(t), c = cos(t), o = 1. - c;
  return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c);
}
void main() {
  // each pixel flies in on its own schedule, top to bottom with some randomness
  float order = aRand.w * .55 + (1. - (aHome.y + 1.3) / 2.4) * .45;
  float t = clamp(uT * 1.7 - order * .7, 0., 1.);
  float e = 1. - pow(1. - t, 3.);
  vec3 scatter = aHome + aRand.xyz * (2.2 + aRand.w * 2.5);
  vec3 p = mix(scatter, aHome, e);
  // the cursor: pixels near the pointer's line of sight are pushed out of the way
  vec3 w = aHome - uRo;
  vec3 d = w - uRd * dot(w, uRd);
  float dist = length(d);
  float h = smoothstep(.3, 0., dist) * uOn * e;
  h = h * h * (3. - 2. * h);
  p += (normalize(d + 1e-5) * .1 - uRd * (.22 + aRand.w * .18)) * h; // lift towards the viewer, spread a little
  p += h * .02 * vec3(sin(uTime * 11. + aRand.w * 60.), cos(uTime * 9. + aRand.w * 40.), 0.);
  mat3 R = rot(aRand.xyz + vec3(.01), (1. - e) * 9. + h * 1.6);
  float s = uSize * (.3 + .7 * e) * (1. - .3 * h);
  vec3 pos = R * (position * s) + p;
  vN = normalize(normalMatrix * (R * normal));
  vUv = uv; vCol = aCol; vHeat = h; vLit = aLit;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
}`
const frag = /* glsl */ `
uniform vec3 uLine; uniform vec3 uInk; uniform vec3 uHot;
varying vec3 vCol; varying vec2 vUv; varying float vHeat; varying vec3 vN; varying float vLit;
void main() {
  float ed = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y));
  float line = 1. - smoothstep(.07, .14, ed);
  float ndl = .5 + .5 * max(dot(vN, normalize(vec3(.35, .6, .75))), 0.);
  vec3 c = vCol * ndl;
  c = mix(c, uHot, smoothstep(.15, 1., vHeat) * .9);
  c = mix(c, mix(uLine, uInk, vLit), line * mix(.55, .6, vLit));
  gl_FragColor = vec4(c, 1.);
}`

function Pixels() {
  const { camera, gl } = useThree()
  const grp = useRef<THREE.Group>(null)
  const { geo, mat } = useMemo(() => {
    const vox = voxelise()
    live.vox = vox.n
    const box = new THREE.BoxGeometry(1, 1, 1)
    const geo = new THREE.InstancedBufferGeometry()
    geo.index = box.index
    geo.setAttribute('position', box.attributes.position)
    geo.setAttribute('normal', box.attributes.normal)
    geo.setAttribute('uv', box.attributes.uv)
    geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(vox.home, 3))
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(vox.col, 3))
    geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(vox.rnd, 4))
    geo.setAttribute('aLit', new THREE.InstancedBufferAttribute(vox.lit, 1))
    geo.instanceCount = vox.n
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: {
        uT: { value: reduced ? 1 : 0 }, uTime: { value: 0 }, uSize: { value: V * 0.86 }, uOn: { value: 0 },
        uRo: { value: new THREE.Vector3() }, uRd: { value: new THREE.Vector3(0, 0, -1) },
        uLine: { value: new THREE.Color(C.paper) }, uInk: { value: new THREE.Color('#9fbcf2') }, uHot: { value: new THREE.Color(C.accent) },
      },
    })
    return { geo, mat }
  }, [])

  // assemble on arrival; a click on her scatters the pixels and rebuilds her
  useEffect(() => {
    const u = mat.uniforms.uT
    const intro = gsap.to(u, { value: 1, duration: reduced ? 0 : 3.2, delay: 0.3, ease: 'power1.inOut' })
    const onDown = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      if (useSite.getState().rise > 0.3 || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return
      intro.kill()
      gsap.timeline().to(u, { value: 0.02, duration: 0.7, ease: 'power3.out' }).to(u, { value: 1, duration: 2.6, ease: 'power2.inOut' })
    }
    window.addEventListener('pointerdown', onDown)
    return () => { intro.kill(); window.removeEventListener('pointerdown', onDown) }
  }, [mat, gl])

  const ray = useMemo(() => new THREE.Raycaster(), [])
  const ndc = useMemo(() => new THREE.Vector2(), [])
  const inv = useMemo(() => new THREE.Matrix4(), [])
  const st = useRef({ yaw: -0.5, auto: 0, pitch: 0 })
  useFrame((state, dt) => {
    const s = st.current
    const u = mat.uniforms
    u.uTime.value = state.clock.elapsedTime
    // slow turn plus a lean towards the cursor
    if (!reduced) s.auto += dt * 0.22
    const pin = import.meta.env.DEV ? (window as unknown as { __yaw?: number }).__yaw : undefined
    const want = pin ?? s.auto + live.mx * 0.7
    s.yaw += (want - s.yaw) * (pin !== undefined ? 1 : 1 - Math.exp(-dt * 2.5))
    s.pitch += (live.my * 0.12 - s.pitch) * (1 - Math.exp(-dt * 2.5))
    const g = grp.current
    if (!g) return
    g.rotation.set(s.pitch, s.yaw, 0)
    live.yaw = s.yaw
    g.updateMatrixWorld()

    // cast the pointer into the figure's own space
    const r = gl.domElement.getBoundingClientRect()
    const inside = live.cx > r.left - 60 && live.cx < r.right + 60 && live.cy > r.top - 60 && live.cy < r.bottom + 60 && useSite.getState().rise < 0.4
    ndc.set(((live.cx - r.left) / r.width) * 2 - 1, -((live.cy - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    inv.copy(g.matrixWorld).invert()
    u.uRo.value.copy(ray.ray.origin).applyMatrix4(inv)
    u.uRd.value.copy(ray.ray.direction).transformDirection(inv)
    u.uOn.value += ((inside ? 1 : 0) - u.uOn.value) * (1 - Math.exp(-dt * 6))
  })

  return (
    <group ref={grp} position-y={0.1}>
      <mesh geometry={geo} material={mat} frustumCulled={false} />
    </group>
  )
}

export function BustCanvas({ active }: { active: boolean }) {
  return (
    <Canvas style={{ pointerEvents: 'none' }} frameloop={active ? 'always' : 'never'} dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 26, position: [0, 0, 6.4] }}>
      <Pixels />
    </Canvas>
  )
}
