import { z } from 'zod'
import { FaceLandmarker, GestureRecognizer, ObjectDetector, PoseLandmarker } from '@mediapipe/tasks-vision'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { createTask, frameGate, mirrorX, MODEL_URLS } from '../lib/vision'
import { isFrame, type Attractor, type Detection, type FrameValue, type LandmarksValue, type Point3 } from '../values'

type Landmark = { x: number; y: number; z: number; visibility?: number }
const toDisplay = (pts: Landmark[], mirrored: boolean): Point3[] =>
  pts.map((p) => ({ x: mirrorX(p.x, mirrored), y: p.y, z: p.z, v: p.visibility }))
const avg = (pts: Point3[], idx: number[]) => {
  let x = 0, y = 0
  for (const i of idx) { x += pts[i].x; y += pts[i].y }
  return { x: x / idx.length, y: y / idx.length }
}
const dist = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y)

export const Hands = defineNode<{ maxHands: number }, AppServices>({
  type: 'vision.hands',
  title: 'Hands',
  category: 'vision',
  description: 'Hand landmarks + gestures. Open palm repels, fist attracts, pinch makes a vortex.',
  inputs: { video: { type: 'video' } },
  outputs: { landmarks: { type: 'landmarks' }, pinch: { type: 'number' }, gesture: { type: 'text' }, count: { type: 'number' } },
  params: z.object({ maxHands: z.number().int().min(1).max(4).default(2).describe('Max hands') }),
  async setup(ctx) {
    ctx.state.task = await createTask((fs, delegate) =>
      GestureRecognizer.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL_URLS.gesture, delegate }, runningMode: 'VIDEO', numHands: ctx.params.maxHands }),
    )
    ctx.state.gate = frameGate()
    ctx.state.gesture = ''
  },
  tick(ctx, inputs) {
    const video = inputs.video
    if (!isFrame(video) || !video.width) return
    const ts = ctx.state.gate(video.frame)
    if (ts === null) return
    const res = (ctx.state.task as GestureRecognizer).recognizeForVideo(video.source as HTMLVideoElement, ts)
    const points = res.landmarks.map((l) => toDisplay(l, video.mirrored))
    const attractors: Attractor[] = []
    let pinch = 0
    points.forEach((pts, i) => {
      const g = res.gestures[i]?.[0]?.categoryName ?? 'None'
      const p = 1 - Math.min(1, Math.max(0, (dist(pts[4], pts[8]) - 0.02) / 0.12))
      pinch = Math.max(pinch, p)
      const palm = avg(pts, [0, 5, 9, 13, 17])
      if (p > 0.75 || g === 'Pointing_Up' || g === 'Victory') attractors.push({ ...palm, mode: 2, strength: 1.2 })
      else if (g === 'Closed_Fist') attractors.push({ ...palm, mode: 1, strength: 1.3 })
      else attractors.push({ ...palm, mode: 0, strength: g === 'Open_Palm' ? 1.4 : 0.8 })
    })
    const value: LandmarksValue = { kind: 'hands', points, attractors }
    ctx.emit('landmarks', value)
    ctx.emit('pinch', pinch)
    ctx.emit('count', points.length)
    const gesture = res.gestures.map((g) => g[0]?.categoryName).filter((n) => n && n !== 'None').join(' + ')
    if (gesture !== ctx.state.gesture) {
      ctx.state.gesture = gesture
      ctx.emit('gesture', gesture)
    }
  },
  dispose(ctx) {
    ctx.state.task?.close()
  },
})

/**
 * 1 when the head and eyes point at the camera, falling to 0 as either turns away.
 * Head yaw/pitch come from the nose against the face outline; eye direction from blendshapes.
 */
function gazeScore(p: Point3[], shape: (name: string) => number, aspect: number) {
  const nose = p[1], left = p[234], right = p[454], top = p[10], chin = p[152]
  const width = Math.abs(right.x - left.x) * aspect || 1e-6
  const height = Math.abs(chin.y - top.y) || 1e-6
  const yaw = ((nose.x - (left.x + right.x) / 2) * aspect) / width
  const pitch = (nose.y - (top.y + chin.y) / 2) / height - 0.08 // the nose tip sits a little below centre
  const eyes = Math.max(
    shape('eyeLookOutLeft'), shape('eyeLookOutRight'),
    shape('eyeLookInLeft'), shape('eyeLookInRight'),
    shape('eyeLookUpLeft'), shape('eyeLookUpRight'),
    shape('eyeLookDownLeft') * 0.7, shape('eyeLookDownRight') * 0.7,
  )
  const off = Math.abs(yaw) * 3.2 + Math.abs(pitch) * 2.4 + Math.max(0, eyes - 0.25) * 1.6
  return Math.max(0, Math.min(1, 1 - off))
}

export const Face = defineNode<Record<string, never>, AppServices>({
  type: 'vision.face',
  title: 'Face',
  category: 'vision',
  description: '478 face landmarks and expressions: mouth open, smile, blink, and whether you are looking at the camera.',
  inputs: { video: { type: 'video' } },
  outputs: {
    landmarks: { type: 'landmarks' },
    mouth: { type: 'number' },
    smile: { type: 'number' },
    blink: { type: 'number' },
    gaze: { type: 'number', label: 'gaze (1 = looking at the lens)' },
  },
  params: z.object({}),
  async setup(ctx) {
    ctx.state.task = await createTask((fs, delegate) =>
      FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL_URLS.face, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true }),
    )
    ctx.state.gate = frameGate()
    ctx.state.mouth = 0
  },
  tick(ctx, inputs) {
    const video = inputs.video
    if (!isFrame(video) || !video.width) return
    const ts = ctx.state.gate(video.frame)
    if (ts === null) return
    const res = (ctx.state.task as FaceLandmarker).detectForVideo(video.source as HTMLVideoElement, ts)
    const shapes = new Map((res.faceBlendshapes[0]?.categories ?? []).map((c) => [c.categoryName, c.score]))
    const s = (n: string) => shapes.get(n) ?? 0
    const mouth = Math.min(1, s('jawOpen') * 1.6)
    ctx.state.mouth += (mouth - ctx.state.mouth) * 0.5
    const points = res.faceLandmarks.map((l) => toDisplay(l, video.mirrored))
    const attractors: Attractor[] = points.map((pts) => ({ x: pts[13].x, y: pts[13].y, mode: 0, strength: ctx.state.mouth * 2 }))
    ctx.emit('landmarks', { kind: 'face', points, attractors, aspect: video.width / video.height } satisfies LandmarksValue)
    ctx.emit('gaze', points[0] ? gazeScore(points[0], s, video.width / video.height) : null)
    ctx.emit('mouth', ctx.state.mouth)
    ctx.emit('smile', (s('mouthSmileLeft') + s('mouthSmileRight')) / 2)
    ctx.emit('blink', (s('eyeBlinkLeft') + s('eyeBlinkRight')) / 2)
  },
  dispose(ctx) {
    ctx.state.task?.close()
  },
})

export const Pose = defineNode<Record<string, never>, AppServices>({
  type: 'vision.pose',
  title: 'Pose',
  category: 'vision',
  description: '33-point body pose. Your wrists become force fields.',
  inputs: { video: { type: 'video' } },
  outputs: { landmarks: { type: 'landmarks' } },
  params: z.object({}),
  async setup(ctx) {
    ctx.state.task = await createTask((fs, delegate) =>
      PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate }, runningMode: 'VIDEO', numPoses: 2 }),
    )
    ctx.state.gate = frameGate()
  },
  tick(ctx, inputs) {
    const video = inputs.video
    if (!isFrame(video) || !video.width) return
    const ts = ctx.state.gate(video.frame)
    if (ts === null) return
    const res = (ctx.state.task as PoseLandmarker).detectForVideo(video.source as HTMLVideoElement, ts)
    const points = res.landmarks.map((l) => toDisplay(l, video.mirrored))
    const attractors: Attractor[] = points.flatMap((pts) => [15, 16].map((i) => ({ x: pts[i].x, y: pts[i].y, mode: 0 as const, strength: 1.2 })))
    ctx.emit('landmarks', { kind: 'pose', points, attractors, aspect: video.width / video.height } satisfies LandmarksValue)
  },
  dispose(ctx) {
    ctx.state.task?.close()
  },
})

export const Objects = defineNode<{ threshold: number; maxResults: number }, AppServices>({
  type: 'vision.objects',
  title: 'Objects',
  category: 'vision',
  description: 'Detects ~80 everyday object classes (EfficientDet-Lite0).',
  inputs: { video: { type: 'video' } },
  outputs: { detections: { type: 'detections' }, labels: { type: 'text' } },
  params: z.object({
    threshold: z.number().min(0.1).max(0.9).default(0.4).describe('Min confidence'),
    maxResults: z.number().int().min(1).max(20).default(8).describe('Max objects'),
  }),
  async setup(ctx) {
    ctx.state.task = await createTask((fs, delegate) =>
      ObjectDetector.createFromOptions(fs, {
        baseOptions: { modelAssetPath: MODEL_URLS.objects, delegate },
        runningMode: 'VIDEO',
        scoreThreshold: ctx.params.threshold,
        maxResults: ctx.params.maxResults,
      }),
    )
    ctx.state.gate = frameGate()
    ctx.state.last = 0
    ctx.state.labels = ''
  },
  tick(ctx, inputs, time) {
    const video = inputs.video as FrameValue | undefined
    if (!isFrame(video) || !video.width || time - ctx.state.last < 90) return
    const ts = ctx.state.gate(video.frame)
    if (ts === null) return
    ctx.state.last = time
    const res = (ctx.state.task as ObjectDetector).detectForVideo(video.source as HTMLVideoElement, ts)
    const aspect = video.width / video.height
    const detections: Detection[] = res.detections.map((d) => {
      const b = d.boundingBox!
      const x = b.originX / video.width
      const w = b.width / video.width
      return {
        label: d.categories[0]?.categoryName ?? 'thing',
        score: d.categories[0]?.score ?? 0,
        box: { x: video.mirrored ? 1 - x - w : x, y: b.originY / video.height, w, h: b.height / video.height },
        aspect,
      }
    })
    ctx.emit('detections', detections)
    const labels = [...new Set(detections.map((d) => d.label))].sort().join(', ')
    if (labels !== ctx.state.labels) {
      ctx.state.labels = labels
      ctx.emit('labels', labels)
    }
  },
  dispose(ctx) {
    ctx.state.task?.close()
  },
})
