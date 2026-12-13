declare module 'troika-three-text' {
  import { Mesh } from 'three'
  export class Text extends Mesh {
    text: string
    font: string
    fontSize: number
    color: number | string
    anchorX: 'left' | 'center' | 'right' | number | string
    anchorY: 'top' | 'top-baseline' | 'middle' | 'bottom-baseline' | 'bottom' | number | string
    textAlign: 'left' | 'right' | 'center' | 'justify'
    maxWidth: number
    letterSpacing: number
    lineHeight: number | 'normal'
    outlineWidth: number | string
    outlineColor: number | string
    outlineOpacity: number
    fillOpacity: number
    sync(callback?: () => void): void
    dispose(): void
  }
}
