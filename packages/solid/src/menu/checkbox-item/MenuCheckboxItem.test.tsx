import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function CheckboxMenu(props: {
  itemProps?: Menu.CheckboxItem.Props | undefined;
  children?: JSX.Element;
}): JSX.Element {
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.CheckboxItem data-testid="item" {...(props.itemProps ?? {})}>
              Check me
              {props.children}
            </Menu.CheckboxItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.CheckboxItem />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="menuitemcheckbox" with aria-checked', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    const item = screen.getByRole('menuitemcheckbox');
    expect(item).toHaveAttribute('aria-checked', 'false');
    expect(item).toHaveAttribute('data-unchecked');
  });

  it('toggles the checked state when clicked (uncontrolled)', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'true');
    expect(item).toHaveAttribute('data-checked');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
    expect(item).toHaveAttribute('data-unchecked');
  });

  it('respects defaultChecked', async () => {
    render(() => <CheckboxMenu itemProps={{ defaultChecked: true }} />);
    await flushMicrotasks();

    expect(screen.getByTestId('item')).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps the menu open when toggled by default', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item'));
    await flushMicrotasks();

    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('closes the menu when closeOnClick is true', async () => {
    render(() => <CheckboxMenu itemProps={{ closeOnClick: true }} />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item'));
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('works as a controlled component', async () => {
    const onCheckedChange = vi.fn();
    const [checked, setChecked] = createSignal(false);

    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.CheckboxItem
                data-testid="item"
                checked={checked()}
                onCheckedChange={(nextChecked, eventDetails) => {
                  onCheckedChange(nextChecked, eventDetails.reason);
                  setChecked(nextChecked);
                }}
              >
                Check me
              </Menu.CheckboxItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    expect(item).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(onCheckedChange).toHaveBeenCalledWith(true, 'item-press');
    expect(item).toHaveAttribute('aria-checked', 'true');
  });

  it('cancelling onCheckedChange prevents the state change', async () => {
    render(() => (
      <CheckboxMenu
        itemProps={{
          onCheckedChange: (_nextChecked, eventDetails) => {
            eventDetails.cancel();
          },
        }}
      />
    ));
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
  });

  it('does not toggle when disabled', async () => {
    render(() => <CheckboxMenu itemProps={{ disabled: true }} />);
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    expect(item).toHaveAttribute('data-disabled');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
  });

  describe('<Menu.CheckboxItemIndicator />', () => {
    it('renders the indicator only while checked', async () => {
      render(() => (
        <CheckboxMenu>
          <Menu.CheckboxItemIndicator data-testid="indicator" />
        </CheckboxMenu>
      ));
      await flushMicrotasks();

      expect(screen.queryByTestId('indicator')).toBeNull();

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      const indicator = screen.getByTestId('indicator');
      expect(indicator).toHaveAttribute('aria-hidden', 'true');
      expect(indicator).toHaveAttribute('data-checked');

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByTestId('indicator')).toBeNull();
      });
    });

    it('keeps the indicator mounted with keepMounted', async () => {
      render(() => (
        <CheckboxMenu>
          <Menu.CheckboxItemIndicator data-testid="indicator" keepMounted />
        </CheckboxMenu>
      ));
      await flushMicrotasks();

      const indicator = screen.getByTestId('indicator');
      expect(indicator).toHaveAttribute('data-unchecked');

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      expect(indicator).toHaveAttribute('data-checked');
    });
  });
});
