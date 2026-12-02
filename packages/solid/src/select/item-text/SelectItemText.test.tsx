import { createRenderer , describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Select.ItemText />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders the item text inside the option', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText data-testid="text">Apple</Select.ItemText>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const text = screen.getByTestId('text');
    expect(text.tagName).toBe('DIV');
    expect(text).toHaveTextContent('Apple');
    expect(screen.getByRole('option', { name: 'Apple' })).toContainElement(text);
  });

  describeConformance(
    (props) => <Select.ItemText {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Select.Root open>
            <Select.Positioner>
              <Select.Item value="">{node()}</Select.Item>
            </Select.Positioner>
          </Select.Root>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('throws a descriptive error when rendered outside <Select.Item>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        renderUpstream(() => (
          <Select.Root open>
            <Select.Positioner>
              <Select.ItemText />
            </Select.Positioner>
          </Select.Root>
        )),
      ).rejects.toThrow(
        'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});
