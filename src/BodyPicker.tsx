import type { BodyColor } from './casePlan'

export type Appearance = { body: BodyColor; setBody: (body: BodyColor) => void }

export function BodyPicker({ body, setBody }: Appearance) {
  return (
    <label className="body-picker">
      Body color
      <select value={body} onChange={(e) => setBody(e.target.value as BodyColor)}>
        <option>White</option>
        <option>Black</option>
      </select>
    </label>
  )
}
