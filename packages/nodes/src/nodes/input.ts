import * as THREE from 'three'
import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import type { AudioValue, FrameValue } from '../values'

const RES = { '480p': [640, 480], '720p': [1280, 720], '1080p': [1920, 1080] } as const

export const Camera = defineNode<{ mirror: boolean; resolution: keyof typeof RES; facing: 'user' | 'environment' }, AppServices>({
  type: 'input.camera',
  title: 'Camera',
  category: 'input',
  description: 'Your webcam as a live video texture.',
  outputs: { video: { type: 'video' } },
  params: z.object({
    mirror: z.boolean().default(true).describe('Mirror (selfie view)'),
    resolution: z.enum(['480p', '720p', '1080p']).default('720p').describe('Resolution'),
    facing: z.enum(['user', 'environment']).default('user').describe('Camera (front / back)'),
  }),
  async setup(ctx) {
    const [width, height] = RES[ctx.params.resolution]
    const stream = await ctx.services.media.camera({ width, height, facing: ctx.params.facing })
    const video = document.createElement('video')
    video.playsInline = true
    video.muted = true
    video.srcObject = stream
    await video.play()
    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    const value: FrameValue = { kind: 'video', source: video, texture, width: video.videoWidth, height: video.videoHeight, mirrored: ctx.params.mirror && ctx.params.facing === 'user', frame: 0 }
    ctx.state.value = value
    ctx.state.video = video
    ctx.state.lastTime = -1
    if ('requestVideoFrameCallback' in video) {
      ctx.state.rvfc = true
      const onFrame = () => {
        if (ctx.signal.aborted) return
        ctx.state.rvfcAt = performance.now()
        value.frame++
        video.requestVideoFrameCallback(onFrame)
      }
      video.requestVideoFrameCallback(onFrame)
    }
  },
  onParams(ctx, params) {
    if (params.resolution !== ctx.params.resolution || params.facing !== ctx.params.facing) return false
    // The back camera is never mirrored: what you see is what is in front of you.
    if (ctx.state.value) ctx.state.value.mirrored = params.mirror && params.facing === 'user'
  },
  tick(ctx) {
    const video = ctx.state.video as HTMLVideoElement
    const value = ctx.state.value as FrameValue
    if (!video || video.readyState < 2) return
    // A hidden tab stops video frame callbacks; fall back to watching currentTime so vision keeps
    // running when something else drives the tick (Desk Guardian's pop-out window).
    const callbacksStale = !ctx.state.rvfc || performance.now() - ((ctx.state.rvfcAt as number) ?? 0) > 250
    if (callbacksStale && video.currentTime !== ctx.state.lastTime) {
      ctx.state.lastTime = video.currentTime
      value.frame++
    }
    if (video.paused && !ctx.signal.aborted) void video.play().catch(() => {})
    value.width = video.videoWidth
    value.height = video.videoHeight
    ctx.emit('video', value)
  },
  dispose(ctx) {
    ;(ctx.state.value as FrameValue | undefined)?.texture.dispose()
    const video = ctx.state.video as HTMLVideoElement | undefined
    if (video) {
      video.pause()
      video.srcObject = null
    }
  },
})

export const Mic = defineNode<{ gain: number }, AppServices>({
  type: 'input.mic',
  title: 'Microphone',
  category: 'input',
  description: 'Live microphone audio (echo-cancelled).',
  outputs: { audio: { type: 'audio' }, level: { type: 'number' } },
  params: z.object({ gain: z.number().min(0).max(4).default(1).describe('Gain') }),
  async setup(ctx) {
    const stream = await ctx.services.media.mic()
    const context = ctx.services.media.audioContext()
    const source = context.createMediaStreamSource(stream)
    const gain = context.createGain()
    gain.gain.value = ctx.params.gain
    source.connect(gain)
    const analyser = context.createAnalyser()
    analyser.fftSize = 512
    gain.connect(analyser)
    ctx.state = { ...ctx.state, source, gain, analyser, buf: new Float32Array(analyser.fftSize), value: { context, node: gain, stream } satisfies AudioValue }
  },
  onParams(ctx, p) {
    ctx.state.gain.gain.value = p.gain
  },
  tick(ctx) {
    const { analyser, buf } = ctx.state as { analyser: AnalyserNode; buf: Float32Array<ArrayBuffer> }
    analyser.getFloatTimeDomainData(buf)
    let sum = 0
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
    ctx.emit('audio', ctx.state.value)
    ctx.emit('level', Math.min(1, Math.sqrt(sum / buf.length) * 4))
  },
  dispose(ctx) {
    ctx.state.source?.disconnect()
    ctx.state.gain?.disconnect()
  },
})
