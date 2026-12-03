import { describe, it, expect } from 'vitest';
import { Dynamic } from '@solidjs/web';
import { screen } from '@solidjs/testing-library';
import type { HTMLProps } from '../../src/internals/types';
import type { ConformantElement, BaseUiConformanceTestsOptions } from '../describeConformance';

export function testRenderProp(
  element: ConformantElement,
  getOptions: () => BaseUiConformanceTestsOptions,
) {
  const {
    render,
    testRenderPropWith: Element = 'div',
    button = false,
    wrappingAllowed = true,
  } = getOptions();
  const nativeButton = Element === 'button';
  function Wrapper(props: object) {
    return wrappingAllowed ? (
      <div data-testid="base-ui-wrapper">
        <Dynamic component={Element} {...props} data-testid="wrapped" />
      </div>
    ) : (
      <Dynamic component={Element} {...props} data-testid="wrapped" />
    );
  }
  describe('prop: render', () => {
    it('renders a customized root element with a function', async () => {
      const testValue = 'custom-value';
      await render(() =>
        element({
          render: (props: HTMLProps) => <Wrapper {...props} data-test-value={testValue} />,
          ...(button && { nativeButton }),
        }),
      );
      expect(screen.queryAllByTestId('base-ui-wrapper')).toHaveLength(wrappingAllowed ? 1 : 0);
      expect(screen.queryByTestId('wrapped')).not.toBe(null);
      expect(screen.queryByTestId('wrapped')).toHaveAttribute('data-test-value', testValue);
    });
    it('renders a customized root element with a tag name', async () => {
      const testValue = 'custom-value';
      await render(() =>
        element({
          render: Element,
          'data-testid': 'custom-root',
          'data-test-value': testValue,
          ...(button && { nativeButton }),
        }),
      );
      const customRoot = screen.getByTestId('custom-root');
      expect(customRoot.tagName).toBe(Element.toUpperCase());
      expect(customRoot).toHaveAttribute('data-test-value', testValue);
    });
    it('should pass the ref to the custom tag', async () => {
      const ref = { current: null as HTMLElement | null };
      await render(() =>
        element({
          ref,
          render: Element,
          'data-testid': 'custom-root',
          ...(button && { nativeButton }),
        }),
      );
      expect(ref.current?.tagName).toBe(Element.toUpperCase());
      expect(ref.current).toBe(screen.getByTestId('custom-root'));
    });
    it('should pass the ref to the custom component', async () => {
      const ref = { current: null as HTMLElement | null };
      await render(() =>
        element({
          ref,
          render: (props: HTMLProps) => <Wrapper {...props} />,
          'data-testid': 'wrapped',
          ...(button && { nativeButton }),
        }),
      );
      expect(ref.current?.tagName).toBe(Element.toUpperCase());
      expect(ref.current).toHaveAttribute('data-testid', 'wrapped');
    });
  });
}
