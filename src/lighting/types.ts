export type LightingMaps = {
  rgb: Record<number, string[]>
  overrides: Record<number, { key: number; lock: 'caps' | 'num' | 'scroll'; color: string }[]>
  fade?: Record<number, number>
}

export type Lighting = {
  on: boolean
  effect: 'Solid' | 'Breathe' | 'Spectrum' | 'Swirl' | 'Layer'
  hue: number
  saturation: number
  brightness: number
  speed: number
  caps: boolean
  num: boolean
  scroll: boolean
}
