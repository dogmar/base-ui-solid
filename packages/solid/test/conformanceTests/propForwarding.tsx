import { describe, it, expect } from 'vitest';
import { Dynamic } from '@solidjs/web';
import { screen } from '@solidjs/testing-library';
import type { HTMLProps } from '../../src/internals/types';
import type { ConformantElement, BaseUiConformanceTestsOptions } from '../describeConformance';

export function testPropForwarding(
  element: ConformantElement,
  getOptions: () => BaseUiConformanceTestsOptions,
) {
  const { render, testRenderPropWith: Element = 'div', button = false } = getOptions();
  const nativeButton = Element === 'button';
  describe('prop forwarding', () => {
    it('forwards custom props to the default element', async () => {
      const otherProps = { lang: 'fr', 'data-foobar': 'custom-value' };
      await render(() => element({ 'data-testid': 'root', ...otherProps }));
      const customRoot = screen.getByTestId('root');
      expect(customRoot).toHaveAttribute('lang', otherProps.lang);
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar']);
    });
    it('forwards custom props to the customized element defined with a function', async () => {
      const otherProps = {
        lang: 'fr',
        'data-foobar': 'custom-value',
        ...(button && { nativeButton }),
      };
      await render(() =>
        element({
          render: (props: HTMLProps) => (
            <Dynamic component={Element} {...props} data-testid="custom-root" />
          ),
          ...otherProps,
        }),
      );
      const customRoot = screen.getByTestId('custom-root');
      expect(customRoot).toHaveAttribute('lang', otherProps.lang);
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar']);
    });
    it('forwards custom props to the customized element defined with a tag name', async () => {
      const otherProps = {
        lang: 'fr',
        'data-foobar': 'custom-value',
        ...(button && { nativeButton }),
      };
      await render(() => element({ render: Element, 'data-testid': 'custom-root', ...otherProps }));
      const customRoot = screen.getByTestId('custom-root');
      expect(customRoot.tagName).toBe(Element.toUpperCase());
      expect(customRoot).toHaveAttribute('lang', otherProps.lang);
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar']);
    });
    it('forwards the custom `style` attribute defined on the component', async () => {
      await render(() => element({ style: { color: 'green' }, 'data-testid': 'custom-root' }));
      const customRoot = screen.getByTestId('custom-root');
      expect(customRoot).toHaveAttribute('style');
      expect(customRoot.getAttribute('style')).toContain('color: green');
    });
  });
}
