import { it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Popover } from '..';
import { Menu } from '../../menu';

async function settle() { flush(); await Promise.resolve(); flush(); await Promise.resolve(); flush(); }

it.each([true, false])('debug inPopover=%s', async (inPopover) => {
  (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  const menuHandle = Menu.createHandle<number>();
  const triggers = () => (
    <>
      <Menu.Trigger handle={menuHandle} id="menu-trigger-1" payload={1}>Menu 1</Menu.Trigger>
      <Menu.Trigger handle={menuHandle} id="menu-trigger-2" payload={2}>Menu 2</Menu.Trigger>
    </>
  );
  const menu = () => (
    <Menu.Root handle={menuHandle}>
      {(arg: { payload: number | undefined }) => (
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="menu-popup">
              <Menu.Item>{`Item ${String(arg.payload)}`}</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      )}
    </Menu.Root>
  );
  render(() => inPopover ? (
    <Popover.Root defaultOpen>
      <Popover.Trigger>Popover</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popover-popup">{triggers()}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
      {menu()}
    </Popover.Root>
  ) : <div>{triggers()}{menu()}</div>);
  await settle();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Menu 1' }));
  await screen.findByRole('menuitem', { name: 'Item 1' });
  await user.click(screen.getByRole('button', { name: 'Menu 2' }));
  await new Promise((r) => setTimeout(r, 100));
  await settle();
  if (!screen.queryByRole('menuitem', { name: 'Item 2' })) throw new Error(document.body.innerHTML);
});
