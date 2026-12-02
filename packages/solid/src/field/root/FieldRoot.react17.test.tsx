import { describe, it } from 'vitest';

// Deliberately omitted: these upstream cases mock React 17's missing useId and
// captureOwnerStack APIs. Solid uses its own ID/hydration implementation and does
// not have this React-version fallback. Ordinary ID and label behavior stays in
// the component's main test file.
describe('React 17 compatibility (not applicable to Solid)', () => {
  it.todo('falls back to a generated id when an explicit control id is removed');
  it.todo('allows mount-time imperative validation before the fallback id is assigned');
  it.todo('reports label mismatches without the owner-stack API');
  it.todo('reports non-native label mismatches without the owner-stack API');
});
