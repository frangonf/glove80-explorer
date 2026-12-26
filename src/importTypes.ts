export type ImportedLayout = {
  name: string
  layers: {
    name: string
    keys: string[]
    decorations?: Array<{ label?: string; description?: string; color?: string } | null>
  }[]
  combos: { name: string; keys: number[]; binding: string; layers: number[]; ms: number }[]
  warnings: string[]
}
export type ImportRequest = { filename: string; files: Record<string, string> }
export type ImportResponse = { layout: ImportedLayout } | { error: string }
