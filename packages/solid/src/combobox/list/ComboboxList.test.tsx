import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen } from '@solidjs/testing-library';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Combobox.List />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  function renderList(rootProps: any = {}, listChildren?: any): ReturnType<typeof render> {
    return render(() => (
      <Combobox.Root items={['a', 'b']} defaultOpen {...rootProps}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List data-testid="list">
                {listChildren ??
                  ((item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>)}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
  }

  it('renders a listbox with tabindex -1', async () => {
    renderList();
    await flushMicrotasks();

    const list = screen.getByTestId('list');
    expect(list).toHaveAttribute('role', 'listbox');
    expect(list).toHaveAttribute('tabindex', '-1');
  });

  it('uses role grid when the root is a grid', async () => {
    renderList({ grid: true });
    await flushMicrotasks();
    expect(screen.getByTestId('list')).toHaveAttribute('role', 'grid');
  });

  it('sets aria-readonly when the root is readOnly', async () => {
    renderList({ readOnly: true });
    await flushMicrotasks();
    expect(screen.getByTestId('list')).toHaveAttribute('aria-readonly', 'true');
  });

  it('renders static JSX children', async () => {
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List data-testid="list">
                <Combobox.Item value="x">x</Combobox.Item>
                <Combobox.Item value="y">y</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
    await flushMicrotasks();

    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('renders function children through the implicit collection', async () => {
    renderList();
    await flushMicrotasks();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('exposes data-empty state when the filtered list is empty', async () => {
    renderList({ items: [] });
    await flushMicrotasks();
    expect(screen.getByTestId('list')).toHaveAttribute('data-empty');
  });
});
