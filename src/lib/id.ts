let counter = 0

/** Short, readable, collision-safe-enough ids for an in-browser workspace. */
export function uid(prefix = 'id'): string {
  counter += 1
  const rand = Math.random().toString(36).slice(2, 7)
  return `${prefix}_${counter.toString(36)}${rand}`
}

/** Deterministic ids used by the sample-data seed so links stay stable. */
export function seedId(prefix: string, n: number | string): string {
  return `${prefix}_${n}`
}
