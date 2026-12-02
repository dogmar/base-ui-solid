/* eslint-disable react/jsx-fragments */
import { it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Toast } from '..';
import { List } from '../utils/test-utils';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}
const LOG: any[] = [];
const d = (el: any) => (el ? String(el.outerHTML).slice(0, 50) : String(el));

it('debug', async () => {
  (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  const user = userEvent.setup();
  const manager = Toast.createToastManager();
  const otherManager = Toast.createToastManager();
  render(() => (
    <>
      <button type="button">origin</button>
      <Toast.Provider toastManager={manager}>
        <Toast.Viewport
          data-testid="vp1"
          onFocus={(event: FocusEvent) => {
            const currentTarget = event.currentTarget as HTMLElement;
            LOG.push(['onFocus', d(event.target)]);
            if (event.target === currentTarget) {
              currentTarget.querySelector<HTMLElement>('[data-testid="root"]')?.focus();
              LOG.push(['after inner focus', d(document.activeElement)]);
            }
          }}
        >
          <List />
        </Toast.Viewport>
      </Toast.Provider>
      <Toast.Provider toastManager={otherManager}>
        <Toast.Viewport data-testid="vp2">
          <List />
        </Toast.Viewport>
      </Toast.Provider>
    </>
  ));
  await settle();
  manager.add({ title: 'title' });
  await settle();
  otherManager.add({ title: 'other' });
  await settle();
  const origin = screen.getByRole('button', { name: 'origin' });
  origin.focus();
  await settle();
  document.addEventListener('focusin', (e) => LOG.push(['focusin', d(e.target)]), true);
  document.addEventListener('focusout', (e) => LOG.push(['focusout', d(e.target), '->', d((e as FocusEvent).relatedTarget)]), true);
  window.addEventListener('keydown', (e) => LOG.push(['win keydown', e.key, e.defaultPrevented]), false);
  const mo = new MutationObserver((records) => {
    records.forEach((r) => {
      r.removedNodes.forEach((n) => LOG.push(['removed', d(n), 'from', d(r.target)]));
      r.addedNodes.forEach((n) => LOG.push(['added', d(n), 'to', d(r.target)]));
    });
  });
  mo.observe(document.body, { childList: true, subtree: true });
  const rootBefore = screen.getAllByTestId('root')[0];
  await user.keyboard('{F6}');
  await settle();
  mo.takeRecords().forEach((r) => {
    r.removedNodes.forEach((n) => LOG.push(['removed', d(n), 'from', d(r.target)]));
    r.addedNodes.forEach((n) => LOG.push(['added', d(n), 'to', d(r.target)]));
  });
  LOG.push(['same root', rootBefore === screen.getAllByTestId('root')[0], rootBefore.isConnected]);
  LOG.push(['after F6 sync', d(document.activeElement)]);
  await settle();
  LOG.push(['after F6', d(document.activeElement)]);
  throw new Error(JSON.stringify(LOG, null, 1));
});
