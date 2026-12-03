import { describe, it } from 'vitest';

// Deliberately omitted: these upstream cases mock React 17's missing useId and
// captureOwnerStack APIs. Solid uses its own ID/hydration implementation and does
// not have this React-version fallback. Ordinary ID and label behavior stays in
// the component's main test file.
describe('React 17 compatibility (not applicable to Solid)', () => {
  it.todo('omits partial ids during SSR and wires relationships after hydration');
  it.todo('registers a submenu trigger after fallback ids resolve');
});
