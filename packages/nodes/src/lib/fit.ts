/**
 * "cover" fitting of a frame (aspect `src`) into the viewport (aspect `dst`).
 * Returns the factor that maps screen-uv offsets into frame-uv offsets.
 */
export function coverScale(src: number, dst: number): [number, number] {
  return dst < src ? [dst / src, 1] : [1, src / dst]
}

/** Frame-uv (0..1, y down) → world coords on the z=0 plane for a cover-fitted frame. */
export function frameToWorld(u: number, v: number, srcAspect: number, view: { width: number; height: number }): [number, number] {
  const [sx, sy] = coverScale(srcAspect, view.width / view.height)
  const screenU = 0.5 + (u - 0.5) / sx
  const screenV = 0.5 + (v - 0.5) / sy
  return [(screenU - 0.5) * view.width, (0.5 - screenV) * view.height]
}
