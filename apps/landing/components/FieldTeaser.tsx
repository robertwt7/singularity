'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const vertex = /* glsl */ `
uniform float uTime;
uniform vec2 uMouse;
uniform float uPixelRatio;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = position;
  float r = length(p.xy);
  float a = atan(p.y, p.x) + uTime * (0.05 + 0.25 / (r + 0.6)) * (0.6 + aSeed * 0.4);
  p.xy = vec2(cos(a), sin(a)) * r;
  p.z += sin(r * 3.0 - uTime * 0.8 + aSeed * 6.28) * 0.18;
  vec2 d = p.xy - uMouse;
  float fall = exp(-dot(d, d) / 0.35);
  p.xy += normalize(d + 1e-4) * fall * 0.9;
  p.z += fall * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.2 + aSeed * 1.8 + fall * 3.0) * uPixelRatio * (4.0 / -mv.z);
  float t = r * 0.35 + aSeed * 0.2 + uTime * 0.03;
  vColor = 0.5 + 0.5 * cos(6.28318 * (vec3(0.62, 0.72, 0.86) + t));
  vColor = mix(vColor, vec3(0.64, 0.6, 1.0), 0.45);
  vAlpha = (0.25 + 0.75 * smoothstep(3.2, 0.2, r)) * (0.6 + fall);
}
`
const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`

/** A spiral galaxy of points that parts around the cursor: the hero's live demo of "you push, it reacts". */
export function FieldTeaser() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50)
    camera.position.set(0, -1.6, 4.2)
    camera.lookAt(0, 0, 0)

    const N = 70_000
    const pos = new Float32Array(N * 3)
    const seed = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const arm = i % 3
      const r = Math.pow(Math.random(), 0.7) * 3.2
      const a = (arm / 3) * Math.PI * 2 + r * 1.4 + (Math.random() - 0.5) * (0.9 - r * 0.15)
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = Math.sin(a) * r
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.25 * (1.2 - r / 3.2)
      seed[i] = Math.random()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const uniforms = { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) }, uPixelRatio: { value: renderer.getPixelRatio() } }
    const mat = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const points = new THREE.Points(geo, mat)
    points.rotation.z = 0.4
    scene.add(points)

    const resize = () => {
      const { width, height } = el.getBoundingClientRect()
      renderer.setSize(width, height, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    const ray = new THREE.Raycaster()
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const hit = new THREE.Vector3()
    const target = new THREE.Vector2(9, 9)
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      if (ray.ray.intersectPlane(plane, hit)) {
        const local = points.worldToLocal(hit.clone())
        target.set(local.x, local.y)
      }
    }
    window.addEventListener('pointermove', onMove)

    let raf = 0
    const t0 = performance.now()
    const frame = () => {
      uniforms.uTime.value = (performance.now() - t0) / 1000
      uniforms.uMouse.value.lerp(target, 0.12)
      renderer.render(scene, camera)
      if (!reduced) raf = requestAnimationFrame(frame)
    }
    frame()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      geo.dispose()
      mat.dispose()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={host} className="absolute inset-0" aria-hidden />
}
