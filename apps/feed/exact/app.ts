import type { Answer, Result, Sources } from './app.contract.d.ts';
import items from './items-1k.json';

export const grants = '';

// The feed's data is the bundled items-1k.json, imported here (docs/recipes/shipped-data.md) and
// answered by this module at run time, as the NitroUI and Expo apps' JavaScript supplies theirs.
//
// Fairness: by default an Exact build bakes a resource's first answer into the plan, so the
// first frame would show the 1,000 rows decoded from the plan, not from TypeScript. Reading
// exactProcess() opts the answer out of that bake ("answers reading exactProcess() are never
// baked", docs/contract-for-agents.md): the first frame shows the empty list and the rows come
// from this module once the host has loaded it (after first pixel).
const sources: Sources = {
  loadItems: (): Result<'loadItems'> => {
    void exactProcess().id;
    return items;
  },
};
export const answer: Answer = (source, args, store, storage, native) =>
  sources[source](args, store, storage, native);
