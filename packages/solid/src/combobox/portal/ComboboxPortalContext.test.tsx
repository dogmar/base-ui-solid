import { captureRenderError } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { useComboboxPortalContext } from './ComboboxPortalContext';

describe('ComboboxPortalContext', () => {
  it('throws a descriptive error when used outside <Combobox.Portal>', async () => {
    function Consumer() {
      useComboboxPortalContext();
      return null;
    }

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Consumer />)).toThrow(
        'Base UI: <Combobox.Portal> is missing.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
