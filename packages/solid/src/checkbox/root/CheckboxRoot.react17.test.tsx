import { describe, it } from 'vitest';

// Deliberately omitted: these upstream cases mock React 17's missing useId and
// captureOwnerStack APIs. Solid uses its own ID/hydration implementation and does
// not have this React-version fallback. Ordinary ID and label behavior stays in
// the component's main test file.
describe('React 17 compatibility (not applicable to Solid)', () => {
  it.todo('drops an explicit id when the prop is removed (nativeButton=%s)');
  it.todo('does not reuse an unmounted Checkbox id for a keyed id-less Checkbox (nativeButton=%s)');
  it.todo('assigns the label association once the fallback ids arrive (nativeButton=%s)');
  it.todo('wires parent aria-controls once the fallback ids are assigned (nativeButton=%s)');
});
