import { renderWithProps, createRenderer, describeConformance } from '#test-utils';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Select.ItemIndicator />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders only inside the selected item', async () => {
    render(() => (
      <Select.Root defaultValue="b">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>a</Select.ItemText>
                <Select.ItemIndicator data-testid="indicator-a" />
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemText>b</Select.ItemText>
                <Select.ItemIndicator data-testid="indicator-b" />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator-a')).toBeNull();
    const indicatorB = screen.getByTestId('indicator-b');
    expect(indicatorB).toHaveAttribute('aria-hidden', 'true');
  });

  it('stays in the DOM with keepMounted', async () => {
    render(() => (
      <Select.Root defaultValue="b">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>a</Select.ItemText>
                <Select.ItemIndicator data-testid="indicator-a" keepMounted />
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemText>b</Select.ItemText>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    expect(screen.getByTestId('indicator-a')).not.toBeNull();
  });

  describeConformance(
    (props) => <Select.ItemIndicator {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(() => (
          <Select.Root open>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Positioner>
              <Select.Item>{node()}</Select.Item>
            </Select.Positioner>
          </Select.Root>
        ));
      },
    }),
  );

  it('settles out of its transition state after the item is deselected', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root multiple defaultOpen defaultValue={['a']}>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                a
                <Select.ItemIndicator keepMounted data-testid="indicator" />
              </Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-selected');

    await user.click(screen.getByRole('option', { name: 'a' }));

    await waitFor(() => {
      expect(indicator).not.toHaveAttribute('data-selected');
    });

    // A kept-mounted indicator must not be left advertising an exit transition once the
    // deselection has finished, or `[data-ending-style]` CSS would stick permanently.
    await waitFor(() => {
      expect(indicator).not.toHaveAttribute('data-ending-style');
    });
  });

  function TestComponent(props: { value: string; keepMounted?: boolean }) {
    return (
      <Select.Root value={props.value} open>
        <Select.Trigger />
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="a">
              a
              <Select.ItemIndicator keepMounted={props.keepMounted} data-testid="indicator" />
            </Select.Item>
            <Select.Item value="b">b</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    );
  }

  it('mounts only while selected when keepMounted is false', async () => {
    const { setProps } = await renderWithProps(renderUpstream, TestComponent, { value: 'b' });

    expect(screen.queryByTestId('indicator')).toBe(null);

    await setProps({ value: 'a' });

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-selected');
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator).not.toHaveAttribute('selected');

    await setProps({ value: 'b' });

    expect(screen.queryByTestId('indicator')).toBe(null);

    await setProps({ value: 'a' });

    expect(screen.getByTestId('indicator')).toHaveAttribute('data-selected');
  });

  it('preserves the kept-mounted element across selection changes', async () => {
    const { setProps } = await renderWithProps(renderUpstream, TestComponent, {
      value: 'b',
      keepMounted: true,
    });
    const indicator = screen.getByTestId('indicator');

    expect(indicator).not.toHaveAttribute('data-selected');

    await setProps({ value: 'a' });

    expect(screen.getByTestId('indicator')).toBe(indicator);
    expect(indicator).toHaveAttribute('data-selected');

    await setProps({ value: 'b' });

    expect(screen.getByTestId('indicator')).toBe(indicator);
    expect(indicator).not.toHaveAttribute('data-selected');
    await waitFor(() => {
      expect(indicator).not.toHaveAttribute('data-ending-style');
    });

    await setProps({ value: 'a' });

    expect(screen.getByTestId('indicator')).toBe(indicator);
    expect(indicator).toHaveAttribute('data-selected');
  });
});
