import { createRenderer } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Autocomplete } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Autocomplete.Item />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders with role option and no aria-selected (selection mode none)', async () => {
    render(() => (
      <Autocomplete.Root items={['a', 'b']} defaultOpen>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).not.toHaveAttribute('aria-selected');
  });

  it('fills the input on click and calls a custom onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(() => (
      <Autocomplete.Root items={['alpha']} openOnInputClick>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(item: string) => (
                  <Autocomplete.Item value={item} onClick={onClick}>
                    {item}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));
    const input = screen.getByTestId('input') as HTMLInputElement;

    await user.click(input);
    await flushMicrotasks();

    await user.click(screen.getByText('alpha'));
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(input.value).toBe('alpha');
    });
  });

  it('marks a disabled item and ignores its activation', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <Autocomplete.Root items={['alpha']} openOnInputClick onValueChange={onValueChange}>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(item: string) => (
                  <Autocomplete.Item value={item} disabled>
                    {item}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));
    const input = screen.getByTestId('input') as HTMLInputElement;

    await user.click(input);
    await flushMicrotasks();

    const option = screen.getByText('alpha');
    expect(option).toHaveAttribute('data-disabled');

    await user.click(option);
    await flushMicrotasks();

    expect(input.value).toBe('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  const { render: renderUpstream } = createRenderer();
  describe('prop: onClick', () => {
    it('calls onClick when clicked with a pointer', async () => {
      const handleClick = vi.fn();
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana']} openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item value={item} onClick={handleClick}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      const option = screen.getByRole('option', { name: 'banana' });
      await user.click(option);

      expect(handleClick.mock.calls.length).toBe(1);
    });
  

    it('calls onClick when selected with Enter key (via root interaction)', async () => {
      const handleClick = vi.fn();
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['one', 'two']} openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item value={item} onClick={handleClick}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      // Move highlight to an option then press Enter to select it
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      expect(handleClick.mock.calls.length).toBe(1);
    });
  
});

  

  it('does not expose data-selected when reopening after a value is chosen', async () => {
    const { user } = await renderUpstream(() => (
      <Autocomplete.Root openOnInputClick>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item value="apple">apple</Autocomplete.Item>
                <Autocomplete.Item value="banana">banana</Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));

    const input = screen.getByTestId('input');

    await user.click(input);
    await user.click(screen.getByRole('option', { name: 'banana' }));
    await user.click(input);

    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'banana' })).not.toHaveAttribute('data-selected'),
    );
  });
});
