// Deterministic row generator shared by every implementation (apps/feed/SPEC.md, section 4).
const A = ['pretty', 'large', 'big', 'small', 'tall', 'short', 'long', 'handsome', 'plain', 'quaint', 'clean', 'elegant', 'easy', 'angry', 'crazy', 'helpful', 'mushy', 'odd', 'unsightly', 'adorable', 'important', 'inexpensive', 'cheap', 'expensive', 'fancy']
const C = ['red', 'yellow', 'blue', 'green', 'pink', 'brown', 'purple', 'brown', 'white', 'black', 'orange']
const N = ['table', 'chair', 'house', 'bbq', 'desk', 'car', 'pony', 'cookie', 'sandwich', 'burger', 'pizza', 'mouse', 'keyboard']

export interface StressRow {
  id: number
  label: string
}

// nextId starts at 1 and is never reset.
let nextId = 1

export function row(id: number): StressRow {
  return { id, label: `${A[id % A.length]} ${C[(id * 7) % C.length]} ${N[(id * 13) % N.length]}` }
}

export function buildRows(count: number): StressRow[] {
  const rows: StressRow[] = new Array(count)
  for (let i = 0; i < count; i++) {
    rows[i] = row(nextId++)
  }
  return rows
}
