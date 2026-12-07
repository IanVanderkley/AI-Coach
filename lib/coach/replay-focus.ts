/** Presentation-only: keep the inspected square, its 5 × 5 neighborhood and
 * any explicitly supplied evidence bright. No hidden mines or solver calls. */
export function isReplayFocusCell(
  index: number,
  inspected: number,
  columns: number,
  cellCount: number,
  important: readonly number[] = [],
  clues: ReadonlySet<number> = new Set(),
  targets: ReadonlySet<number> = new Set(),
): boolean {
  if (
    !Number.isInteger(columns) ||
    columns <= 0 ||
    !Number.isInteger(cellCount) ||
    cellCount <= 0 ||
    cellCount % columns !== 0 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= cellCount ||
    !Number.isInteger(inspected) ||
    inspected < 0 ||
    inspected >= cellCount
  )
    return true;
  if (important.includes(index) || clues.has(index) || targets.has(index)) return true;
  return (
    Math.abs(Math.floor(index / columns) - Math.floor(inspected / columns)) <= 2 &&
    Math.abs((index % columns) - (inspected % columns)) <= 2
  );
}
