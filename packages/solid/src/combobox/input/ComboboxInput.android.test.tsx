import { expect, vi, describe, it } from 'vitest';
import { Combobox } from '@base-ui/solid/combobox';
import { createRenderer } from '#test-utils';
import { fireEvent, screen } from '@solidjs/testing-library';

vi.mock('../../base-utils/platform', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../base-utils/platform')>();
  return {
    ...actual,
    platform: {
      ...actual.platform,
      os: {
        ...actual.platform.os,
        android: true,
      },
    },
  };
});

describe('<Combobox.Input /> on Android', () => {
  const { render } = createRenderer();

  it('propagates changes during Android composition', async () => {
    const onInputValueChange = vi.fn();
    await render(() => (
      <Combobox.Root onInputValueChange={onInputValueChange}>
        <Combobox.Input />
      </Combobox.Root>
    ));

    const input = screen.getByRole('combobox');
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'a' } });

    expect(onInputValueChange).toHaveBeenCalledWith('a', expect.anything());
  });
});
