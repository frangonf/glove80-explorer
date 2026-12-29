// Top view in key pitches, with positive depth toward the typist. Each
// segment ends at (x, depth), optionally preceded by two Bézier controls.
export const caseStart = [-0.23, 0.33] as const
export const caseEdges = [
  [1.7, 0.26],
  [2.07, -0.05],
  [3.42, -0.135],
  [5.2, -0.09],
  [5.2, 0.93],
  [6.27, 0.93],
  [6.27, 4.65],
  [7.46, 5.01, 8.48, 6.09, 9.05, 7.34],
  [7.21, 8.547],
  [6.54, 7.22, 5.74, 6.57, 4.36, 6.53],
  [-0.23, 6.61],
] as const
export const columnShift = [0.52, 0.5, 0.08, -0.07, 0.04, 0.18]
export type BodyColor = 'White' | 'Black'
