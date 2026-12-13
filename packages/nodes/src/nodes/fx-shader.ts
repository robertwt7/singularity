import * as THREE from 'three'
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { coverScale } from '../lib/fit'
import { isFrame, type FrameValue } from '../values'

const MODES = ['clean', 'thermal', 'glitch', 'kaleido', 'dream', 'halftone'] as const

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

const fragmentShader = /* glsl */ `
uniform sampler2D uTex;
uniform sampler2D uPrev;
uniform float uMix, uMirror, uPrevMirror, uTime, uAmount, uMode, uAspect;
uniform vec2 uCover, uPrevCover;
varying vec2 vUv;

vec2 fuv(vec2 uv, vec2 cover, float mirror) { vec2 f = 0.5 + (uv - 0.5) * cover; if (mirror > 0.5) f.x = 1.0 - f.x; return f; }
vec3 cur(vec2 uv) { return texture2D(uTex, fuv(uv, uCover, uMirror)).rgb; }
vec3 prev(vec2 uv) { return texture2D(uPrev, fuv(uv, uPrevCover, uPrevMirror)).rgb; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 thermal(float t) {
  vec3 c = mix(vec3(0.02, 0.0, 0.15), vec3(0.35, 0.0, 0.6), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.95, 0.1, 0.25), smoothstep(0.25, 0.5, t));
  c = mix(c, vec3(1.0, 0.62, 0.0), smoothstep(0.5, 0.75, t));
  return lin(mix(c, vec3(1.0, 1.0, 0.85), smoothstep(0.75, 1.0, t)));
}

void main() {
  vec2 uv = vUv;
  vec3 col;
  float t = uTime;
  if (uMode < 0.5) {
    col = cur(uv);
  } else if (uMode < 1.5) {
    float l = pow(luma(cur(uv)), 0.8);
    col = thermal(clamp(l + 0.06 * sin(t * 0.002 + uv.y * 24.0) * uAmount, 0.0, 1.0));
    col += lin(vec3(0.0, 0.25, 0.3)) * step(0.985, fract(uv.y * 180.0 - t * 0.0004)) * 0.4;
  } else if (uMode < 2.5) {
    float band = floor(uv.y * 28.0);
    float n = hash(vec2(band, floor(t * 0.008)));
    float shift = (n > 0.82 ? (n - 0.82) * 0.5 : 0.0) * uAmount;
    vec2 u2 = uv + vec2(shift, 0.0);
    float split = 0.007 * uAmount;
    col = vec3(cur(u2 + vec2(split, 0.0)).r, cur(u2).g, cur(u2 - vec2(split, 0.0)).b);
    col *= 0.88 + 0.12 * sin(uv.y * 900.0);
  } else if (uMode < 3.5) {
    vec2 p = uv - 0.5; p.x *= uAspect;
    float a = atan(p.y, p.x), r = length(p);
    float seg = 6.28318 / (6.0 + floor(uAmount * 6.0));
    a = mod(a + t * 0.00008, seg); a = abs(a - seg * 0.5);
    vec2 q = vec2(cos(a), sin(a)) * r; q.x /= uAspect;
    col = cur(q + 0.5);
  } else if (uMode < 4.5) {
    vec2 w = uv + 0.005 * vec2(sin(uv.y * 11.0 + t * 0.0013), cos(uv.x * 9.0 + t * 0.0011)) * uAmount;
    float n = noise(uv * 5.0 + t * 0.00025);
    float m = smoothstep(n - 0.2, n + 0.2, uMix * 1.4 - 0.2);
    col = mix(prev(w), cur(w), m);
  } else {
    float l = luma(cur(uv));
    vec2 g = uv * vec2(uAspect, 1.0) * 110.0;
    float d = length(fract(g) - 0.5);
    col = vec3(smoothstep(l * 0.62, l * 0.62 - 0.08, d)) * lin(mix(vec3(0.2, 0.85, 1.0), vec3(1.0), l));
  }
  gl_FragColor = vec4(col, 1.0);
}
`

const blank = new THREE.DataTexture(new Uint8Array([8, 8, 12, 255]), 1, 1)
blank.needsUpdate = true

export const ShaderFx = defineNode<{ mode: (typeof MODES)[number]; amount: number; fade: number }, AppServices>({
  type: 'fx.shader',
  title: 'Shader FX',
  category: 'fx',
  description: 'Full-screen looks: thermal, glitch, kaleidoscope, dream-dissolve, halftone.',
  inputs: { video: { type: 'video' }, amount: { type: 'number' } },
  outputs: { layer: { type: 'layer' } },
  params: z.object({
    mode: z.enum(MODES).default('clean').describe('Look'),
    amount: z.number().min(0).max(1).default(0.6).describe('Intensity'),
    fade: z.number().min(0.05).max(3).default(0.7).describe('Dissolve time (s)'),
  }),
  setup(ctx) {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTex: { value: blank },
        uPrev: { value: blank },
        uMix: { value: 1 },
        uMirror: { value: 0 },
        uPrevMirror: { value: 0 },
        uCover: { value: new THREE.Vector2(1, 1) },
        uPrevCover: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uAmount: { value: ctx.params.amount },
        uMode: { value: MODES.indexOf(ctx.params.mode) },
        uAspect: { value: 1 },
      },
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
    mesh.frustumCulled = false
    ctx.state.mesh = mesh
    ctx.state.u = material.uniforms
  },
  onParams(ctx, p) {
    ctx.state.u.uMode.value = MODES.indexOf(p.mode)
    ctx.state.u.uAmount.value = p.amount
  },
  tick(ctx, inputs, time, dt) {
    const u = ctx.state.u as Record<string, THREE.IUniform>
    const view = ctx.services.stage.viewport()
    const mesh = ctx.state.mesh as THREE.Mesh
    mesh.scale.set(view.width, view.height, 1)
    u.uTime.value = time
    u.uAspect.value = view.width / view.height
    const amount = typeof inputs.amount === 'number' ? inputs.amount : ctx.params.amount
    u.uAmount.value += (amount - u.uAmount.value) * 0.2
    const frame = inputs.video as FrameValue | undefined
    if (isFrame(frame) && frame.width) {
      if (frame.texture !== u.uTex.value) {
        u.uPrev.value = u.uTex.value
        u.uPrevCover.value.copy(u.uCover.value)
        u.uPrevMirror.value = u.uMirror.value
        u.uTex.value = frame.texture
        u.uMix.value = u.uPrev.value === blank ? 1 : 0
      }
      const [sx, sy] = coverScale(frame.width / frame.height, view.width / view.height)
      u.uCover.value.set(sx, sy)
      u.uMirror.value = frame.mirrored ? 1 : 0
    }
    u.uMix.value = Math.min(1, u.uMix.value + dt / 1000 / ctx.params.fade)
    ctx.emit('layer', mesh)
  },
  dispose(ctx) {
    const mesh = ctx.state.mesh as THREE.Mesh
    mesh.geometry.dispose()
    ;(mesh.material as THREE.Material).dispose()
  },
})
