import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { caps, comboGuide, euro, glyphGuide, table } from '../model'
import { Graphic, height, stepBoard, width, wrap } from './graphics'
import { videoType } from './video'
import { GuideExport } from './GuideExport'

describe('guide output', () => {
  it.each([0, 32])('shows the same holds, tap glyph and release as base %i', (base) => {
    const guide = glyphGuide(base, euro)
    const hold = stepBoard(guide, base, 0)
    const tapIndex = guide.steps.findIndex(
      (s, i) => s.kind === 'Tap' && s.keys.some((k) => stepBoard(guide, base, i).legends?.[k] === '€'),
    )
    expect(tapIndex).toBeGreaterThan(0)
    const tap = stepBoard(guide, base, tapIndex)
    expect(tap.held).toContain(guide.steps[0].keys[0])
    expect(hold.legends?.[guide.steps[0].keys[0]]).toBe(table[base][guide.steps[0].keys[0]].tap)
    const release = stepBoard(guide, base, guide.steps.length - 1)
    expect(release.selected).toEqual([])
    expect(release.layer).toBe(base)
    const frame = renderToStaticMarkup(<Graphic guide={guide} base={base} index={tapIndex} />)
    expect(frame).toContain('viewBox="0 0 ' + width + ' ' + height + '"')
    expect(frame.match(/data-pos=/g)).toHaveLength(80)
    expect(frame).toContain('€')
    expect(frame).toContain('Keep holding')
  })
  it('keeps individual gradient definitions and all steps in a vector poster', () => {
    const guide = glyphGuide(0, euro)
    const markup = renderToStaticMarkup(<Graphic guide={guide} base={0} />)
    expect(markup.match(/data-pos=/g)).toHaveLength(80 * guide.steps.length)
    const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(guide.steps.length)
    expect(new Set(ids).size).toBe(ids.length)
    expect(markup).toContain('stroke-dasharray="12 7"')
    expect(markup).not.toContain('href=')
    expect(markup).not.toContain('<image')
    expect(markup).not.toContain('<script')
  })
  it('renders the complete highlighted chord and escapes guide text', () => {
    const guide = { ...comboGuide(0, caps), title: '<script> & "Ctrl"' }
    const markup = renderToStaticMarkup(<Graphic guide={guide} base={0} />)
    expect(markup.match(/class="cap lit/g)).toHaveLength(guide.steps[0].keys.length)
    expect(markup).toContain('Press together')
    expect(markup).toContain('&lt;script&gt;')
    expect(markup).not.toContain('<script>')
    expect(wrap(guide.note, 32).join(' ')).toBe(guide.note)
  })
  it('requires both a canvas stream and an available video codec', () => {
    try {
      vi.stubGlobal('HTMLCanvasElement', { prototype: {} })
      vi.stubGlobal('MediaRecorder', { isTypeSupported: (type: string) => type === 'video/mp4' })
      expect(videoType()).toBeUndefined()
      vi.stubGlobal('HTMLCanvasElement', { prototype: { captureStream: vi.fn() } })
      expect(videoType()).toBe('video/mp4')
      vi.stubGlobal('MediaRecorder', { isTypeSupported: () => true })
      expect(videoType()).toBe('video/webm;codecs=vp8')
      vi.stubGlobal('MediaRecorder', { isTypeSupported: () => false })
      expect(videoType()).toBeUndefined()
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('preserves the poster fallback without a browser recorder', () => {
    const markup = renderToStaticMarkup(<GuideExport guide={glyphGuide(0, euro)} base={0} />)
    expect(videoType()).toBeUndefined()
    expect(markup).toContain('Download SVG poster')
    expect(markup).toContain('cannot record canvas video')
  })
})
