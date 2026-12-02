import { it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Popover } from '..';
import { Menu } from '../../menu';

async function settle() { flush(); await Promise.resolve(); flush(); await Promise.resolve(); flush(); }

it('popover payload', async () => {
  (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  const h = Popover.createHandle<number>();
  render(() => (
    <div>
      <Popover.Trigger handle={h} payload={1}>P1</Popover.Trigger>
      <Popover.Trigger handle={h} payload={2}>P2</Popover.Trigger>
      <Popover.Root handle={h}>
        {(arg: { payload: number | undefined }) => (
          <Popover.Portal><Popover.Positioner><Popover.Popup>{`Item ${String(arg.payload)}`}</Popover.Popup></Popover.Positioner></Popover.Portal>
        )}
      </Popover.Root>
    </div>
  ));
  await settle();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'P1' }));
  await screen.findByText('Item 1');
  await user.click(screen.getByRole('button', { name: 'P2' }));
  await new Promise((r) => setTimeout(r, 100));
  await settle();
  if (!screen.queryByText('Item 2')) throw new Error('TEXT:' + (document.querySelector('[role=dialog],[role=menu]')?.outerHTML ?? 'none'));
});
it('menu payload', async () => {
  (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  const h = Menu.createHandle<number>();
  render(() => (
    <div>
      <Menu.Trigger handle={h} payload={1}>P1</Menu.Trigger>
      <Menu.Trigger handle={h} payload={2}>P2</Menu.Trigger>
      <Menu.Root handle={h}>
        {(arg: { payload: number | undefined }) => (
          <Menu.Portal><Menu.Positioner><Menu.Popup><span data-testid="t">{`Item ${String(arg.payload)}`}</span></Menu.Popup></Menu.Positioner></Menu.Portal>
        )}
      </Menu.Root>
    </div>
  ));
  await settle();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'P1' }));
  await screen.findByText('Item 1');
  await user.click(screen.getByRole('button', { name: 'P2' }));
  await new Promise((r) => setTimeout(r, 100));
  await settle();
  if (!screen.queryByText('Item 2')) throw new Error('TEXT:' + (document.querySelector('[role=dialog],[role=menu]')?.outerHTML ?? 'none'));
});
