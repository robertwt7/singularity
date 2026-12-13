import * as THREE from 'three'
import { GPUComputationRenderer, type Variable } from 'three/examples/jsm/misc/GPUComputationRenderer.js'
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { coverScale, frameToWorld } from '../lib/fit'
import { isFrame, isLandmarks, type FrameValue } from '../values'

const MAX_ATTRACTORS = 6
const DENSITY = { '64k': 256, '144k': 384, '262k': 512 } as const
const PALETTES = ['source', 'ember', 'ice', 'mono', 'aurora'] as const

const velocityShader = /* glsl */ `
uniform sampler2D tVideo;
uniform vec2 uCover, uView;
uniform float uMirror, uTime, uDt, uEnergy, uDepth, uIntro;
uniform vec4 uAttr[${MAX_ATTRACTORS}];
uniform float uAttrCount;

vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 2.1 + t) + cos(p.z * 1.7 - t * 0.7),
    sin(p.z * 2.3 + t * 0.8) + cos(p.x * 1.9 + t),
    sin(p.x * 1.6 - t * 0.6) + cos(p.y * 2.7 + t * 0.9)
  );
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 pos = texture2D(texturePosition, uv).xyz;
  vec3 vel = texture2D(textureVelocity, uv).xyz;

  vec2 f = 0.5 + (uv - 0.5) * uCover;
  if (uMirror > 0.5) f.x = 1.0 - f.x;
  float lum = dot(texture2D(tVideo, f).rgb, vec3(0.299, 0.587, 0.114));
  vec3 home = vec3((uv - 0.5) * uView, (lum - 0.4) * uDepth * uView.y * 0.35);

  vec3 force = (home - pos) * (7.0 * uIntro);
  float R = 0.16 * uView.y;
  for (int i = 0; i < ${MAX_ATTRACTORS}; i++) {
    if (float(i) >= uAttrCount) break;
    vec4 a = uAttr[i];
    vec2 d = pos.xy - a.xy;
    float r = length(d) + 1e-4;
    float fall = exp(-(r * r) / (R * R));
    vec2 n = d / r;
    if (a.z < 0.5) { force.xy += n * a.w * fall * 55.0; force.z += a.w * fall * 18.0; }
    else if (a.z < 1.5) { force.xy -= n * a.w * fall * 38.0; force.z -= a.w * fall * 8.0; }
    else { force.xy += vec2(-n.y, n.x) * a.w * fall * 70.0 - d * fall * 6.0; force.z += sin(r * 40.0 - uTime * 0.01) * fall * 6.0; }
  }

  float e = uEnergy * uEnergy;
  force += flow(pos * 1.3, uTime * 0.0008) * (0.25 + e * 14.0);
  force += normalize(pos + vec3(0.0001)) * e * 40.0;

  vel = vel * exp(-3.2 * uDt) + force * uDt;
  gl_FragColor = vec4(vel, 1.0);
}
`

const positionShader = /* glsl */ `
uniform float uDt;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 p = texture2D(texturePosition, uv);
  vec3 v = texture2D(textureVelocity, uv).xyz;
  gl_FragColor = vec4(p.xyz + v * uDt, 1.0);
}
`

const renderVertex = /* glsl */ `
uniform sampler2D tPos, tVel, tVideo;
uniform vec2 uCover;
uniform float uMirror, uSize, uPixelRatio, uPalette, uTime;
attribute vec2 ref;
varying vec3 vColor;
varying float vAlpha;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 p = texture2D(tPos, ref).xyz;
  float speed = length(texture2D(tVel, ref).xyz);
  vec2 f = 0.5 + (ref - 0.5) * uCover;
  if (uMirror > 0.5) f.x = 1.0 - f.x;
  vec3 c = texture2D(tVideo, f).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 col;
  if (uPalette < 0.5) col = c;
  else if (uPalette < 1.5) col = lin(mix(vec3(0.55, 0.05, 0.0), vec3(1.0, 0.78, 0.35), l)) * (0.25 + l * 1.4);
  else if (uPalette < 2.5) col = lin(mix(vec3(0.02, 0.08, 0.35), vec3(0.65, 0.95, 1.0), l)) * (0.3 + l * 1.3);
  else if (uPalette < 3.5) col = vec3(l * 1.2);
  else col = lin(0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + l * 0.8 + ref.x * 0.3 + uTime * 0.00005))) * (0.3 + l);
  vColor = col + speed * 0.03 * vec3(0.5, 0.8, 1.0);
  vAlpha = 0.35 + 0.65 * l;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * uPixelRatio * (0.55 + l * 0.9 + min(speed * 0.02, 1.0)) * (5.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`

const renderFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.05, d) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`

const grey = new THREE.DataTexture(new Uint8Array([60, 60, 70, 255]), 1, 1)
grey.needsUpdate = true

interface ParticleParams {
  density: keyof typeof DENSITY
  palette: (typeof PALETTES)[number]
  depth: number
  size: number
}

export const Particles = defineNode<ParticleParams, AppServices>({
  type: 'fx.particles',
  title: 'Particle Field',
  category: 'fx',
  description: 'A GPU-simulated particle field that becomes the video, reacts to hands and explodes with energy.',
  inputs: { video: { type: 'video' }, landmarks: { type: 'landmarks' }, energy: { type: 'number' } },
  outputs: { layer: { type: 'layer' } },
  params: z.object({
    density: z.enum(['64k', '144k', '262k']).default('262k').describe('Particles'),
    palette: z.enum(PALETTES).default('source').describe('Palette'),
    depth: z.number().min(0).max(2).default(0.6).describe('Depth relief'),
    size: z.number().min(0.5).max(6).default(2.2).describe('Point size'),
  }),
  setup(ctx) {
    const renderer = ctx.services.stage.renderer()
    const size = DENSITY[ctx.params.density]
    const gpu = new GPUComputationRenderer(size, size, renderer)
    const pos0 = gpu.createTexture()
    const vel0 = gpu.createTexture()
    const pa = pos0.image.data as Float32Array
    for (let i = 0; i < pa.length; i += 4) {
      const u = Math.random() * Math.PI * 2
      const v = Math.acos(2 * Math.random() - 1)
      const r = 5 + Math.random() * 4
      pa[i] = r * Math.sin(v) * Math.cos(u)
      pa[i + 1] = r * Math.sin(v) * Math.sin(u)
      pa[i + 2] = r * Math.cos(v) - 4
      pa[i + 3] = 1
    }
    const velVar = gpu.addVariable('textureVelocity', velocityShader, vel0)
    const posVar = gpu.addVariable('texturePosition', positionShader, pos0)
    gpu.setVariableDependencies(velVar, [posVar, velVar])
    gpu.setVariableDependencies(posVar, [posVar, velVar])
    Object.assign(velVar.material.uniforms, {
      tVideo: { value: grey },
      uCover: { value: new THREE.Vector2(1, 1) },
      uView: { value: new THREE.Vector2(8, 4.6) },
      uMirror: { value: 0 },
      uTime: { value: 0 },
      uDt: { value: 0.016 },
      uEnergy: { value: 0 },
      uDepth: { value: ctx.params.depth },
      uIntro: { value: 0 },
      uAttr: { value: Array.from({ length: MAX_ATTRACTORS }, () => new THREE.Vector4()) },
      uAttrCount: { value: 0 },
    })
    posVar.material.uniforms.uDt = { value: 0.016 }
    const err = gpu.init()
    if (err) throw new Error(err)

    const refs = new Float32Array(size * size * 2)
    for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k += 2) {
      refs[k] = (x + 0.5) / size
      refs[k + 1] = (y + 0.5) / size
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(size * size * 3), 3))
    geometry.setAttribute('ref', new THREE.BufferAttribute(refs, 2))
    const material = new THREE.ShaderMaterial({
      vertexShader: renderVertex,
      fragmentShader: renderFragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        tPos: { value: null },
        tVel: { value: null },
        tVideo: { value: grey },
        uCover: { value: new THREE.Vector2(1, 1) },
        uMirror: { value: 0 },
        uSize: { value: ctx.params.size },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uPalette: { value: PALETTES.indexOf(ctx.params.palette) },
        uTime: { value: 0 },
      },
    })
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    Object.assign(ctx.state, { gpu, velVar, posVar, points, energy: 0, born: performance.now() })
  },
  onParams(ctx, p) {
    if (DENSITY[p.density] !== DENSITY[ctx.params.density]) return false
    const ru = (ctx.state.points as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms
    ru.uSize.value = p.size
    ru.uPalette.value = PALETTES.indexOf(p.palette)
    ;(ctx.state.velVar as Variable).material.uniforms.uDepth.value = p.depth
  },
  tick(ctx, inputs, time, dt) {
    const { gpu, velVar, posVar } = ctx.state as { gpu: GPUComputationRenderer; velVar: Variable; posVar: Variable }
    const points = ctx.state.points as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
    const vu = velVar.material.uniforms
    const ru = points.material.uniforms
    const view = ctx.services.stage.viewport()
    const step = Math.min(dt / 1000, 1 / 30)
    vu.uDt.value = step
    posVar.material.uniforms.uDt.value = step
    vu.uTime.value = time
    ru.uTime.value = time
    vu.uView.value.set(view.width, view.height)
    vu.uIntro.value = Math.min(1, (performance.now() - ctx.state.born) / 2500) ** 2

    const frame = inputs.video as FrameValue | undefined
    const aspect = isFrame(frame) && frame.width ? frame.width / frame.height : view.width / view.height
    if (isFrame(frame) && frame.width) {
      const [sx, sy] = coverScale(aspect, view.width / view.height)
      for (const u of [vu, ru]) {
        u.tVideo.value = frame.texture
        u.uCover.value.set(sx, sy)
        u.uMirror.value = frame.mirrored ? 1 : 0
      }
    }

    const lm = inputs.landmarks
    const attrs = vu.uAttr.value as THREE.Vector4[]
    let n = 0
    if (isLandmarks(lm)) {
      for (const a of lm.attractors.slice(0, MAX_ATTRACTORS)) {
        const [wx, wy] = frameToWorld(a.x, a.y, aspect, view)
        attrs[n++].set(wx, wy, a.mode, a.strength)
      }
    }
    vu.uAttrCount.value = n

    const target = typeof inputs.energy === 'number' ? Math.min(1.5, inputs.energy) : 0
    ctx.state.energy += (target - ctx.state.energy) * (target > ctx.state.energy ? 0.5 : 0.08)
    vu.uEnergy.value = ctx.state.energy

    gpu.compute()
    ru.tPos.value = gpu.getCurrentRenderTarget(posVar).texture
    ru.tVel.value = gpu.getCurrentRenderTarget(velVar).texture
    ru.uPixelRatio.value = ctx.services.stage.renderer().getPixelRatio()
    ctx.emit('layer', points)
  },
  dispose(ctx) {
    ;(ctx.state.gpu as GPUComputationRenderer | undefined)?.dispose()
    const points = ctx.state.points as THREE.Points | undefined
    points?.geometry.dispose()
    ;(points?.material as THREE.Material | undefined)?.dispose()
  },
})
