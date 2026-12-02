// Deterministic row generator, identical across frameworks (SPEC "Stress").
export type StressRow = { id: number; label: string };

const A = ['pretty','large','big','small','tall','short','long','handsome','plain','quaint','clean','elegant','easy','angry','crazy','helpful','mushy','odd','unsightly','adorable','important','inexpensive','cheap','expensive','fancy'];
const C = ['red','yellow','blue','green','pink','brown','purple','brown','white','black','orange'];
const N = ['table','chair','house','bbq','desk','car','pony','cookie','sandwich','burger','pizza','mouse','keyboard'];

// nextId starts at 1 and is never reset
let nextId = 1;

export function row(id: number): StressRow {
  return { id, label: `${A[id % A.length]} ${C[(id * 7) % C.length]} ${N[(id * 13) % N.length]}` };
}

export function buildRows(count: number): StressRow[] {
  const out = new Array<StressRow>(count);
  for (let i = 0; i < count; i++) out[i] = row(nextId++);
  return out;
}

export function updateEvery10th(rows: StressRow[]): StressRow[] {
  const out = rows.slice();
  for (let i = 0; i < out.length; i += 10) out[i] = { id: out[i].id, label: out[i].label + ' !!!' };
  return out;
}

export function swapRows(rows: StressRow[]): StressRow[] {
  if (rows.length < 999) return rows.slice();
  const out = rows.slice();
  const t = out[1];
  out[1] = out[998];
  out[998] = t;
  return out;
}
