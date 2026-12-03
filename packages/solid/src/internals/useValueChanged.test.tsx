import { expect, vi, describe, it } from 'vitest';
import { createRenderer, renderWithProps } from '#test-utils';
import { useValueChanged } from './useValueChanged';

describe('useValueChanged', () => {
  const { render } = createRenderer();

  // React repeats this case with StrictMode; Solid has no StrictMode render replay.
  // Solid does not replay effects in Strict Mode.
  it.each([false])(
    'retains -0 as the previous value without treating it as a change from 0 (strict: %s)',
    async () => {
      const onChange = vi.fn();

      function Test(props: { value: number }) {
        useValueChanged(() => props.value, onChange);
        return null;
      }

      const { setProps } = await renderWithProps(render, Test, { value: 0 });
      await setProps({ value: -0 });
      expect(onChange).not.toHaveBeenCalled();

      await setProps({ value: 1 });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(Object.is(onChange.mock.calls[0][0], -0)).toBe(true);
    },
  );
});
