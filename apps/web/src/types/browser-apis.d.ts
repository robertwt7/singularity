// Newer browser APIs that TypeScript's DOM types don't cover yet. Every use checks for them first.

// Document Picture-in-Picture (Chrome and Edge 116+): an always-on-top window holding any HTML.
interface DocumentPictureInPicture extends EventTarget {
  requestWindow(options?: { width?: number; height?: number; disallowReturnToOpener?: boolean; preferInitialWindowPlacement?: boolean }): Promise<Window>
  readonly window: Window | null
}
declare var documentPictureInPicture: DocumentPictureInPicture | undefined

// Built-in AI translation (Chrome 138+ on desktop): models download once, then run on the device.
type AIAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available'

interface AICreateMonitor extends EventTarget {
  addEventListener(type: 'downloadprogress', listener: (e: Event & { loaded: number; total?: number }) => void): void
}

interface TranslatorInstance {
  translate(input: string, options?: { signal?: AbortSignal }): Promise<string>
  destroy(): void
}

declare var Translator:
  | {
      availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<AIAvailability>
      create(options: { sourceLanguage: string; targetLanguage: string; monitor?: (m: AICreateMonitor) => void; signal?: AbortSignal }): Promise<TranslatorInstance>
    }
  | undefined
