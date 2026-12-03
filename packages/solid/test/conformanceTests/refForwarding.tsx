import { describe, it, expect } from 'vitest';
import { createRef } from '../../src/solid-utils/refs';
import type { ConformantElement, BaseUiConformanceTestsOptions } from '../describeConformance';

export function testRefForwarding(
  element: ConformantElement,
  getOptions: () => BaseUiConformanceTestsOptions,
) {
  describe('ref', () => {
    it('attaches the ref', async () => {
      const { render, refInstanceof } = getOptions();
      const ref = createRef<HTMLElement>();
      await render(() => element({ ref }));
      expect(ref.current).toBeInstanceOf(refInstanceof);
    });
  });
}
