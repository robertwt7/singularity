export interface Keys {
  falKey?: string
  anthropicKey?: string
  ownerToken?: string
}

const KEY = 'singularity.keys'

export const loadKeys = (): Keys => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Keys
  } catch {
    return {}
  }
}

export const saveKeys = (k: Keys) => localStorage.setItem(KEY, JSON.stringify(k))

export function clientId() {
  let id = localStorage.getItem('singularity.clientId')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('singularity.clientId', id)
  }
  return id
}
