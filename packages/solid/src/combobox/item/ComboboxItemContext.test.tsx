import { captureRenderError } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { useComboboxItemContext } from './ComboboxItemContext';

describe('ComboboxItemContext', () => {
  it('throws a descriptive error when used outside <Combobox.Item>', async () => {
    function Consumer() {
      useComboboxItemContext();
      return null;
    }

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Consumer />)).toThrow(
        'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
