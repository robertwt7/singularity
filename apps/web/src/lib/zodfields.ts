import type { z } from 'zod'

export type Field =
  | { key: string; label: string; kind: 'number'; min: number; max: number; step: number }
  | { key: string; label: string; kind: 'enum'; options: string[] }
  | { key: string; label: string; kind: 'boolean' }
  | { key: string; label: string; kind: 'string'; multiline: boolean }

const MULTILINE = new Set(['prompt', 'system', 'template'])

/** Introspect a zod object schema into form fields for the inspector. */
export function fieldsOf(schema: z.ZodTypeAny): Field[] {
  const shape = (schema as z.AnyZodObject)._def?.shape?.() as Record<string, z.ZodTypeAny> | undefined
  if (!shape) return []
  return Object.entries(shape).flatMap(([key, outer]): Field[] => {
    const label = outer.description ?? key
    let inner = outer
    while (inner._def?.innerType) inner = inner._def.innerType
    const t = inner._def?.typeName as string
    if (t === 'ZodNumber') {
      const checks = (inner._def.checks ?? []) as { kind: string; value?: number }[]
      const min = checks.find((c) => c.kind === 'min')?.value ?? 0
      const max = checks.find((c) => c.kind === 'max')?.value ?? 1
      const isInt = checks.some((c) => c.kind === 'int')
      return [{ key, label, kind: 'number', min, max, step: isInt ? 1 : (max - min) / 100 }]
    }
    if (t === 'ZodEnum') return [{ key, label, kind: 'enum', options: inner._def.values as string[] }]
    if (t === 'ZodBoolean') return [{ key, label, kind: 'boolean' }]
    if (t === 'ZodString') return [{ key, label, kind: 'string', multiline: MULTILINE.has(key) }]
    return []
  })
}
