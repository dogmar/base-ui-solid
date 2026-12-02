import { captureRenderError } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { useComboboxPositionerContext } from './ComboboxPositionerContext';

describe('ComboboxPositionerContext', () => {
  it('throws a descriptive error when a required consumer is outside the positioner', async () => {
    function Consumer() {
      useComboboxPositionerContext();
      return null;
    }

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Consumer />)).toThrow(
        'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
