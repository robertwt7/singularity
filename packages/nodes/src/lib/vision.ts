import { FilesetResolver } from '@mediapipe/tasks-vision'

const VERSION = '1.4.0'
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`
const MODELS = 'https://storage.googleapis.com/mediapipe-models'

export const MODEL_URLS = {
  gesture: `${MODELS}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
  face: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  pose: `${MODELS}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
  objects: `${MODELS}/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite`,
}

type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>
let fileset: Promise<Fileset> | null = null
const getFileset = () => (fileset ??= FilesetResolver.forVisionTasks(WASM))

/** Create a MediaPipe task, preferring the GPU delegate and falling back to CPU. */
export async function createTask<T>(create: (fs: Fileset, delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  const fs = await getFileset()
  try {
    return await create(fs, 'GPU')
  } catch (err) {
    console.warn('[vision] GPU delegate failed, falling back to CPU', err)
    return create(fs, 'CPU')
  }
}

/**
 * MediaPipe wants strictly increasing timestamps per task, and running a task twice on the
 * same video frame is wasted work. This tracks both.
 */
export function frameGate() {
  let lastFrame = -1
  let lastTs = 0
  return (frame: number): number | null => {
    if (frame === lastFrame) return null
    lastFrame = frame
    const now = performance.now()
    lastTs = now > lastTs ? now : lastTs + 1
    return lastTs
  }
}

export const mirrorX = (x: number, mirrored: boolean) => (mirrored ? 1 - x : x)
