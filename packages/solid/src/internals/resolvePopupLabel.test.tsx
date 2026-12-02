import { expect, describe, it } from 'vitest';
import { resolvePopupLabel } from './resolvePopupLabel';

describe('resolvePopupLabel', () => {
  it('falls back to the trigger id', () => {
    expect(resolvePopupLabel({}, null, 'trigger')).toBe('trigger');
  });

  it("uses the component's own label instead of the trigger", () => {
    expect(resolvePopupLabel({ render: 'div', 'aria-label': 'Commands' }, null, 'trigger')).toBe(
      undefined,
    );
  });

  // Deliberately omitted: "reads a server-created render element's label".
  // This inspects React.lazy Server Component payloads. Solid render callbacks
  // are opaque; native props belong directly on the component using render.
});
