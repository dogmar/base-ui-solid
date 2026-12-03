import { describe, it, expect } from 'vitest';
import { screen } from '@solidjs/testing-library';
import type { ConformantElement, BaseUiConformanceTestsOptions } from '../describeConformance';

export function testClassName(
  element: ConformantElement,
  getOptions: () => BaseUiConformanceTestsOptions,
) {
  describe('prop: className', () => {
    it('should apply the className to the root element when passed as a string', async () => {
      await getOptions().render(() => element({ className: 'test-class', 'data-testid': 'root' }));
      expect(screen.getByTestId('root')).toHaveClass('test-class');
    });
  });
}
