import { captureRenderError } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { useComboboxGroupContext } from './ComboboxGroupContext';

describe('ComboboxGroupContext', () => {
  it('throws a descriptive error when used outside <Combobox.Group>', async () => {
    function Consumer() {
      useComboboxGroupContext();
      return null;
    }

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Consumer />)).toThrow(
        'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
