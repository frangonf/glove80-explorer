import { channels, hex, strips } from './engine'
import type { Lighting } from './types'

// Illustrative hardware state only. The USB host is active and all four Bluetooth slots are unused.
const example = { left: 80, right: 60, usb: true }

const red = '#500000'
const green = '#005000'
const magenta = '#500050'
const white = '#505050'
const lilac = '#210940'

// app/src/rgb_underglow.c uses a 25 ms status clock and a 0–256 fixed-point blend.
// The two terms are truncated separately before addition.
export function statusFrame(
  raw: string[],
  lighting: Lighting,
  active: number[],
  elapsedMs: number,
): string[] {
  const step = Math.floor(elapsedMs / 25)
  if (step <= 0 || step >= 400) return raw
  const blend =
    step < 20 ? Math.floor((step * 256) / 20) : 256 - Math.floor((Math.max(0, step - 320) * 256) / 80)
  const status = Array<string>(40).fill('#000000')

  // glove80_lh.dts underglow-indicators specifies strip addresses, not key indices.
  for (const [i, address] of [35, 29, 23, 17, 11, 6].entries()) {
    if (i === 0 || active.includes(i)) status[address] = magenta
  }
  for (const [i, address] of [36, 30, 24, 18, 12, 7].entries()) {
    if (example.left >= i * 20) status[address] = green
  }
  for (const [i, address] of [37, 31, 25, 19, 13, 8].entries()) {
    if (example.right >= i * 20) status[address] = green
  }
  if (lighting.caps) status[22] = red
  if (lighting.num) status[16] = red
  if (lighting.scroll) status[10] = red
  for (const address of [3, 4, 0, 1]) status[address] = lilac
  status[5] = example.usb ? white : lilac

  const result = raw.slice()
  const mix = (a: number, b: number) => ((a * (256 - blend)) >> 8) + ((b * blend) >> 8)
  strips[0].forEach((key, index) => {
    const [r, g, b] = channels(raw[key])
    const [sr, sg, sb] = channels(status[index])
    result[key] = hex(mix(r, sr), mix(g, sg), mix(b, sb))
  })
  return result
}
