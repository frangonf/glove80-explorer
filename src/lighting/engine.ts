import type { Lighting, LightingMaps } from './types'

// glove80_{lh,rh}_defconfig and app/Kconfig.defaults, before any saved settings.
export const defaults: Lighting = {
  on: false,
  effect: 'Swirl',
  hue: 285,
  saturation: 75,
  brightness: 16,
  speed: 3,
  caps: false,
  num: false,
  scroll: false,
}

export const effects: Lighting['effect'][] = ['Solid', 'Breathe', 'Spectrum', 'Swirl', 'Layer']

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function adjust(s: Lighting, command: string): Lighting {
  switch (command) {
    case 'RGB_TOG':
      return { ...s, on: !s.on }
    case 'RGB_ON':
    case 'RGB_OFF':
      return { ...s, on: command === 'RGB_ON' }
    case 'RGB_EFF':
    case 'RGB_EFR': {
      const index = effects.indexOf(s.effect) + (command === 'RGB_EFF' ? 1 : -1)
      return { ...s, effect: effects[(index + effects.length) % effects.length] }
    }
    case 'RGB_HUI':
    case 'RGB_HUD':
      return { ...s, hue: (s.hue + (command === 'RGB_HUI' ? 10 : -10) + 360) % 360 }
    case 'RGB_SAI':
    case 'RGB_SAD':
      return { ...s, saturation: clamp(s.saturation + (command === 'RGB_SAI' ? 10 : -10), 0, 100) }
    case 'RGB_BRI':
    case 'RGB_BRD':
      return { ...s, brightness: clamp(s.brightness + (command === 'RGB_BRI' ? 4 : -4), 0, 100) }
    case 'RGB_SPI':
    case 'RGB_SPD':
      return { ...s, speed: clamp(s.speed + (command === 'RGB_SPI' ? 1 : -1), 1, 5) }
    default:
      return s
  }
}

// Strip index -> logical key position, from the pixel-lookup tables in glove80_{lh,rh}.dts.
// Each half starts its own 40-pixel rainbow at its first thumb key.
export const strips = [
  [
    52, 53, 54, 69, 70, 71, 15, 27, 39, 51, 4, 14, 26, 38, 50, 68, 3, 13, 25, 37, 49, 67, 2, 12, 24, 36,
    48, 66, 1, 11, 23, 35, 47, 65, 0, 10, 22, 34, 46, 64,
  ],
  [
    57, 56, 55, 74, 73, 72, 16, 28, 40, 58, 5, 17, 29, 41, 59, 75, 6, 18, 30, 42, 60, 76, 7, 19, 31, 43,
    61, 77, 8, 20, 32, 44, 62, 78, 9, 21, 33, 45, 63, 79,
  ],
]

const black = '#000000'
const byte = (n: number) => Math.trunc(n).toString(16).padStart(2, '0')
export const hex = (r: number, g: number, b: number) => ('#' + byte(r) + byte(g) + byte(b)).toUpperCase()

export function channels(color: string) {
  const packed = parseInt(color.slice(1), 16)
  return [packed >> 16, (packed >> 8) & 255, packed & 255]
}

// Match app/src/rgb_underglow.c's single-precision HSV conversion and truncation.
function hsv(hue: number, saturation: number, brightness: number): string {
  const f32 = Math.fround
  const i = Math.floor(hue / 60)
  const v = f32(brightness / 100)
  const s = f32(saturation / 100)
  const f = f32(f32(f32(hue / 360) * 6) - i)
  const p = f32(v * f32(1 - s))
  const q = f32(v * f32(1 - f32(f * s)))
  const t = f32(v * f32(1 - f32(f32(1 - f) * s)))
  const [r, g, b] = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ][i % 6]
  return hex(f32(r * 255), f32(g * 255), f32(b * 255))
}

// tick counts 25 ms since toggle/effect change, or 50 ms since layer activation in Layer mode.
export function pixels(
  s: Lighting,
  maps: LightingMaps | undefined,
  layer: number,
  tick: number,
): string[] {
  const out = Array<string>(80).fill(black)
  if (!s.on) return out
  if (s.effect === 'Layer') {
    const row = maps?.rgb[layer]
    if (!row) return out
    const colors = row.slice()
    for (const { key, lock, color } of maps?.overrides[layer] ?? []) {
      if (s[lock]) colors[key] = color
    }
    // fade-delay defaults to -1. A configured delay starts a subtractive fade.
    const delay = maps?.fade?.[layer] ?? -1
    const fade = delay < 0 ? 0 : s.speed * Math.max(0, tick - delay * 20 + 1)
    const channel = (n: number) => Math.max(0, Math.floor((s.brightness * n) / 255) - fade)
    return out.map((_, key) => {
      const [r, g, b] = channels(colors[key] ?? black)
      return hex(channel(r), channel(g), channel(b))
    })
  }
  if (s.effect === 'Breathe') {
    const stride = s.speed * 10
    const step = (tick % (Math.floor(2400 / stride) + 1)) * stride
    const value = Math.floor(Math.abs(step - 1200) / 12)
    return out.fill(hsv(s.hue, s.saturation, Math.floor((80 * value) / 100)))
  }
  const value = 4 + Math.floor((76 * s.brightness) / 100)
  if (s.effect === 'Swirl') {
    for (const strip of strips) {
      strip.forEach((key, index) => {
        out[key] = hsv((9 * index + 2 * tick * s.speed) % 360, s.saturation, value)
      })
    }
    return out
  }
  const hue = s.effect === 'Spectrum' ? (tick * s.speed) % 360 : s.hue
  return out.fill(hsv(hue, s.saturation, value))
}

// Lift dim LEDs on screen with a gamma curve on peak intensity, preserving hue.
export function displayColor(raw: string): string {
  const [r, g, b] = channels(raw)
  const peak = Math.max(r, g, b)
  if (!peak) return black
  const gain = (255 / peak) ** (1 - 1 / 2.2)
  return hex(Math.round(r * gain), Math.round(g * gain), Math.round(b * gain))
}
