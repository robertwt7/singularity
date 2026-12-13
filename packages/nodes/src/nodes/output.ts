import type * as THREE from 'three'
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'

const PORTS = ['layer1', 'layer2', 'layer3', 'layer4'] as const

export const Stage = defineNode<{ bloom: number; grain: number; chroma: number; vignette: number }, AppServices>({
  type: 'output.stage',
  title: 'Stage',
  category: 'output',
  description: 'The final output. Layers stack bottom (1) to top (4), with bloom, grain and lens effects.',
  inputs: Object.fromEntries(PORTS.map((p, i) => [p, { type: 'layer' as const, label: `Layer ${i + 1}` }])),
  params: z.object({
    bloom: z.number().min(0).max(3).default(0.9).describe('Bloom'),
    grain: z.number().min(0).max(1).default(0.12).describe('Film grain'),
    chroma: z.number().min(0).max(1).default(0.25).describe('Chromatic aberration'),
    vignette: z.number().min(0).max(1).default(0.55).describe('Vignette'),
  }),
  setup(ctx) {
    ctx.state.mounted = new Map<string, THREE.Object3D>()
    ctx.services.stage.setFx(ctx.params)
  },
  onParams(ctx, p) {
    ctx.services.stage.setFx(p)
  },
  tick(ctx, inputs) {
    const mounted = ctx.state.mounted as Map<string, THREE.Object3D>
    PORTS.forEach((port, i) => {
      const key = `${ctx.id}:${port}`
      const obj = inputs[port] as THREE.Object3D | undefined
      const current = mounted.get(key)
      if (obj === current) return
      if (current) ctx.services.stage.unmount(key)
      if (obj) {
        obj.renderOrder = i
        obj.traverse((o) => (o.renderOrder = i))
        ctx.services.stage.mount(key, obj)
        mounted.set(key, obj)
      } else mounted.delete(key)
    })
  },
  dispose(ctx) {
    for (const key of (ctx.state.mounted as Map<string, THREE.Object3D>).keys()) ctx.services.stage.unmount(key)
  },
})
