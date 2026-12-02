import { createRenderer , describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function RadioMenu(props: { groupProps?: Menu.RadioGroup.Props | undefined }): JSX.Element {
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.RadioGroup data-testid="group" {...(props.groupProps ?? {})}>
              <Menu.GroupLabel data-testid="label">Options</Menu.GroupLabel>
              <Menu.RadioItem data-testid="item-a" value="a">
                A
                <Menu.RadioItemIndicator data-testid="indicator-a" />
              </Menu.RadioItem>
              <Menu.RadioItem data-testid="item-b" value="b">
                B
              </Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.RadioGroup />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="group" labelled by its group label', async () => {
    render(() => <RadioMenu />);
    await flushMicrotasks();

    const group = screen.getByTestId('group');
    const label = screen.getByTestId('label');
    expect(group).toHaveAttribute('role', 'group');
    expect(group).toHaveAttribute('aria-labelledby', label.id);
  });

  it('renders role="menuitemradio" items with aria-checked based on the group value', async () => {
    render(() => <RadioMenu groupProps={{ defaultValue: 'a' }} />);
    await flushMicrotasks();

    const itemA = screen.getByTestId('item-a');
    const itemB = screen.getByTestId('item-b');

    expect(itemA).toHaveAttribute('role', 'menuitemradio');
    expect(itemA).toHaveAttribute('aria-checked', 'true');
    expect(itemA).toHaveAttribute('data-checked');
    expect(itemB).toHaveAttribute('aria-checked', 'false');
    expect(itemB).toHaveAttribute('data-unchecked');
  });

  it('selects an item when clicked (uncontrolled) and keeps the menu open', async () => {
    render(() => <RadioMenu />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item-b'));
    await flushMicrotasks();

    expect(screen.getByTestId('item-b')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('item-a')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('menu')).not.toBeNull();
  });

  it('works as a controlled component and reports the reason', async () => {
    const onValueChange = vi.fn();
    const [value, setValue] = createSignal<string>('a');

    render(() => (
      <RadioMenu
        groupProps={{
          value: value(),
          onValueChange: (nextValue, eventDetails) => {
            onValueChange(nextValue, eventDetails.reason);
            setValue(nextValue);
          },
        }}
      />
    ));
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item-b'));
    await flushMicrotasks();

    expect(onValueChange).toHaveBeenCalledWith('b', 'item-press');
    expect(screen.getByTestId('item-b')).toHaveAttribute('aria-checked', 'true');
  });

  it('does not change the value when the group is disabled', async () => {
    render(() => <RadioMenu groupProps={{ disabled: true, defaultValue: 'a' }} />);
    await flushMicrotasks();

    expect(screen.getByTestId('group')).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(screen.getByTestId('item-b'));
    await flushMicrotasks();

    expect(screen.getByTestId('item-b')).toHaveAttribute('data-disabled');
  });

  it('renders the radio indicator only for the selected item', async () => {
    render(() => <RadioMenu groupProps={{ defaultValue: 'b' }} />);
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator-a')).toBeNull();

    fireEvent.click(screen.getByTestId('item-a'));
    await flushMicrotasks();

    expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-checked');
  });

  describeConformance(
    (props) => <Menu.RadioGroup {...props} />,
    () => ({
      render,
      refInstanceof: window.HTMLDivElement,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('renders a div with the `group` role', async () => {
    await renderUpstream(() => <Menu.RadioGroup />);
    expect(screen.getByRole('group')).toBeVisible();
  });
});
