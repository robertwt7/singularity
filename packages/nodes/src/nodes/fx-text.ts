/// <reference path="../troika.d.ts" />
import * as THREE from 'three'
import { Text } from 'troika-three-text'
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { frameToWorld } from '../lib/fit'
import { isDetections, type Detection } from '../values'

const FONT = 'https://cdn.jsdelivr.net/fontsource/fonts/space-grotesk@latest/latin-500-normal.woff'
const MONO = 'https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-500-normal.woff'

interface Label {
  text: Text
  frame: THREE.LineSegments
  x: number
  y: number
  w: number
  h: number
}

function makeLabel(group: THREE.Group): Label {
  const text = new Text()
  text.font = MONO
  text.color = 0x9ffcff
  text.anchorX = 'left'
  text.anchorY = 'bottom'
  text.outlineWidth = '6%'
  text.outlineColor = 0x001014
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3))
  const frame = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x7cf8ff, transparent: true, opacity: 0.9, depthTest: false }))
  frame.frustumCulled = false
  group.add(text, frame)
  return { text, frame, x: 0, y: 0, w: 0, h: 0 }
}

function bracket(geo: THREE.BufferGeometry, x0: number, y0: number, x1: number, y1: number) {
  const k = Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 0.22
  const p = geo.attributes.position as THREE.BufferAttribute
  const segs = [
    [x0, y0, x0 + k, y0], [x0, y0, x0, y0 - k],
    [x1, y0, x1 - k, y0], [x1, y0, x1, y0 - k],
    [x0, y1, x0 + k, y1], [x0, y1, x0, y1 + k],
    [x1, y1, x1 - k, y1], [x1, y1, x1, y1 + k],
  ]
  segs.forEach(([a, b, c, d], i) => {
    p.setXYZ(i * 2, a, b, 0.2)
    p.setXYZ(i * 2 + 1, c, d, 0.2)
  })
  p.needsUpdate = true
}

export const Text3D = defineNode<{ style: 'subtitle' | 'title' | 'labels'; hold: number; size: number }, AppServices>({
  type: 'fx.text3d',
  title: 'Text',
  category: 'fx',
  description: 'Subtitles, giant titles, or AR labels anchored to detected objects.',
  inputs: { text: { type: 'text' }, detections: { type: 'detections' } },
  outputs: { layer: { type: 'layer' } },
  params: z.object({
    style: z.enum(['subtitle', 'title', 'labels']).default('subtitle').describe('Style'),
    hold: z.number().min(1).max(60).default(9).describe('Hold (s)'),
    size: z.number().min(0.3).max(3).default(1).describe('Size'),
  }),
  setup(ctx) {
    const group = new THREE.Group()
    const main = new Text()
    main.font = FONT
    main.color = 0xffffff
    main.anchorX = 'center'
    main.textAlign = 'center'
    main.outlineWidth = '3%'
    main.outlineColor = 0x000000
    main.outlineOpacity = 0.5
    main.fillOpacity = 0
    group.add(main)
    Object.assign(ctx.state, { group, main, labels: [] as Label[], changedAt: -Infinity, text: '' })
  },
  onInput(ctx, port, value) {
    if (port !== 'text' || typeof value !== 'string') return
    const main = ctx.state.main as Text
    main.text = ctx.params.style === 'title' ? value.toUpperCase() : value
    main.sync()
    ctx.state.changedAt = performance.now()
  },
  tick(ctx, inputs) {
    const view = ctx.services.stage.viewport()
    const main = ctx.state.main as Text
    const k = ctx.params.size
    if (ctx.params.style === 'title') {
      main.fontSize = view.height * 0.11 * k
      main.maxWidth = view.width * 0.85
      main.anchorY = 'middle'
      main.position.set(0, 0, 0.5)
      main.letterSpacing = -0.02
    } else {
      main.fontSize = view.height * 0.04 * k
      main.maxWidth = view.width * 0.62
      main.anchorY = 'bottom'
      main.position.set(0, -view.height / 2 + view.height * 0.08, 0.5)
    }
    const age = (performance.now() - ctx.state.changedAt) / 1000
    const target = age < ctx.params.hold ? 1 : 0
    main.fillOpacity += (target - main.fillOpacity) * 0.08
    main.outlineOpacity = main.fillOpacity * 0.5

    const det = inputs.detections
    const labels = ctx.state.labels as Label[]
    const list: Detection[] = isDetections(det) ? det : []
    while (labels.length < list.length) labels.push(makeLabel(ctx.state.group))
    labels.forEach((l, i) => {
      const d = list[i]
      l.text.visible = l.frame.visible = !!d
      if (!d) return
      const ease = (a: number, b: number) => (a === 0 ? b : a + (b - a) * 0.35)
      l.x = ease(l.x, d.box.x)
      l.y = ease(l.y, d.box.y)
      l.w = ease(l.w, d.box.w)
      l.h = ease(l.h, d.box.h)
      const [x0, y0] = frameToWorld(l.x, l.y, d.aspect, view)
      const [x1, y1] = frameToWorld(l.x + l.w, l.y + l.h, d.aspect, view)
      bracket(l.frame.geometry, x0, y0, x1, y1)
      const label = `${d.label.toUpperCase()}  ${Math.round(d.score * 100)}%`
      if (l.text.text !== label) {
        l.text.text = label
        l.text.sync()
      }
      l.text.fontSize = view.height * 0.022 * k
      l.text.position.set(x0, y0 + view.height * 0.008, 0.3)
    })
    ctx.emit('layer', ctx.state.group)
  },
  dispose(ctx) {
    ;(ctx.state.main as Text).dispose()
    for (const l of ctx.state.labels as Label[]) {
      l.text.dispose()
      l.frame.geometry.dispose()
    }
  },
})
