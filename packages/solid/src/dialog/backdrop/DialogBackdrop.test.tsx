import { createSignal, flush } from 'solid-js';
import { createRenderer, describeConformance } from '#test-utils';

import { beforeEach, describe, expect, it } from 'vitest';

import { fireEvent, render, screen } from '@solidjs/testing-library';

import { Dialog } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Dialog.Backdrop />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('has role="presentation" and transition data attributes', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Popup />
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    const backdrop = screen.getByTestId('backdrop');
    expect(backdrop).toHaveAttribute('role', 'presentation');
    expect(backdrop).toHaveAttribute('data-open');
  });

  it('has data-closed when rendered while closed via keepMounted', async () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
        <Dialog.Portal keepMounted>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Popup />
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    const backdrop = screen.getByTestId('backdrop');
    expect(backdrop).toHaveAttribute('data-closed');
    expect(backdrop).toHaveAttribute('hidden');

    fireEvent.click(screen.getByTestId('trigger'));
    await settle();

    expect(backdrop).toHaveAttribute('data-open');
    expect(backdrop).not.toHaveAttribute('hidden');
  });

  describe('prop: forceRender', () => {
    it('renders only the root backdrop by default', async () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="parent-backdrop" />
            <Dialog.Popup>
              <Dialog.Root defaultOpen>
                <Dialog.Portal>
                  <Dialog.Backdrop data-testid="nested-backdrop" />
                  <Dialog.Popup />
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      expect(screen.getByTestId('parent-backdrop')).toBeInTheDocument();
      expect(screen.queryByTestId('nested-backdrop')).toBeNull();
    });

    it('always renders when true', async () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="parent-backdrop" />
            <Dialog.Popup>
              <Dialog.Root defaultOpen>
                <Dialog.Portal>
                  <Dialog.Backdrop data-testid="nested-backdrop" forceRender />
                  <Dialog.Popup>
                    <Dialog.Root defaultOpen>
                      <Dialog.Portal>
                        <Dialog.Backdrop data-testid="third-backdrop" forceRender />
                        <Dialog.Popup />
                      </Dialog.Portal>
                    </Dialog.Root>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      expect(screen.getByTestId('parent-backdrop')).toBeInTheDocument();
      expect(screen.getByTestId('third-backdrop')).toBeInTheDocument();
      expect(screen.getByTestId('nested-backdrop')).toBeInTheDocument();
    });

    it('always renders by default when not nested', async () => {
      await renderUpstream(() => (
        <Dialog.Root open>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByTestId('backdrop')).not.toBe(null);
    });

    it('renders only the root backdrop with multiple nesting levels', async () => {
      function App() {
        const [level2Open, setLevel2Open] = createSignal(true);
        const [level3Open, setLevel3Open] = createSignal(true);

        return (
          <Dialog.Root open>
            <Dialog.Backdrop data-testid="level-1-backdrop" />
            <Dialog.Portal>
              <Dialog.Popup>
                Level 1 dialog
                <Dialog.Root open={level2Open()} onOpenChange={setLevel2Open}>
                  <Dialog.Backdrop data-testid="level-2-backdrop" />
                  <Dialog.Portal>
                    <Dialog.Popup>
                      Level 2 dialog
                      <Dialog.Root open={level3Open()} onOpenChange={setLevel3Open}>
                        <Dialog.Backdrop data-testid="level-3-backdrop" />
                        <Dialog.Portal>
                          <Dialog.Popup>Level 3 dialog</Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        );
      }

      await renderUpstream(() => <App />);

      expect(screen.getByTestId('level-1-backdrop')).not.toBe(null);
      expect(screen.queryByTestId('level-2-backdrop')).toBe(null);
      expect(screen.queryByTestId('level-3-backdrop')).toBe(null);
    });
  });

  describeConformance(
    (props) => <Dialog.Backdrop {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) => {
        return render(() => (
          <Dialog.Root open modal={false}>
            {node()}
          </Dialog.Root>
        ));
      },
    }),
  );

  it('has role="presentation"', async () => {
    await renderUpstream(() => (
      <Dialog.Root open>
        <Dialog.Backdrop data-testid="backdrop" />
      </Dialog.Root>
    ));

    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation');
  });
});
