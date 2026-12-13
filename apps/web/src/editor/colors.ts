import type { Category, PortType } from '@singularity/core'

export const CATEGORY_COLOR: Record<Category, string> = {
  input: 'var(--color-cat-input)',
  vision: 'var(--color-cat-vision)',
  audio: 'var(--color-cat-audio)',
  ai: 'var(--color-cat-ai)',
  transform: 'var(--color-cat-transform)',
  fx: 'var(--color-cat-fx)',
  output: 'var(--color-cat-output)',
}

export const CATEGORY_LABEL: Record<Category, string> = {
  input: 'Inputs',
  vision: 'Vision',
  audio: 'Sound',
  ai: 'Generative AI',
  transform: 'Logic',
  fx: 'Visuals',
  output: 'Output',
}

export const PORT_COLOR: Record<PortType, string> = {
  video: '#6fe3f5',
  image: '#9fd8ff',
  landmarks: '#b39bff',
  detections: '#d6a6ff',
  audio: '#f7a8d8',
  text: '#ffd36a',
  number: '#8ff0b4',
  trigger: '#c9f27a',
  layer: '#ff9fae',
  any: '#ffffff',
}
