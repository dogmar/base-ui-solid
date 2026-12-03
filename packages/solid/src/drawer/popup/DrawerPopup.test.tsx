import { createEffect, flush } from 'solid-js';
import { renderWithProps, createRenderer, act, describeConformance, isJSDOM } from '#test-utils';
import { AlertDialog } from '@base-ui/solid/alert-dialog';
import { Dialog } from '@base-ui/solid/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { useDialogRootContext } from '../../dialog/root/DialogRootContext';
import { useDrawerRootContext } from '../root/DrawerRootContext';

import { Drawer } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Drawer.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('warns in development when not rendered within a viewport', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      render(() => (
        <Drawer.Root open>
          <Drawer.Portal>
            <Drawer.Popup>Drawer</Drawer.Popup>
          </Drawer.Portal>
        </Drawer.Root>
      ));
      await settle();

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            'Base UI: <Drawer.Popup> expected to be rendered within <Drawer.Viewport>.',
          ),
        );
      });
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  describe('prop: id', () => {
    it('sets a custom id that the trigger controls', async () => {
      render(() => (
        <Drawer.Root>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup id="custom-popup" />
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));
      await settle();

      const trigger = screen.getByRole('button', { name: 'Open' });
      fireEvent.click(trigger);
      await settle();

      expect(screen.getByRole('dialog')).toHaveAttribute('id', 'custom-popup');
      expect(trigger).toHaveAttribute('aria-controls', 'custom-popup');
    });

    it('keeps the generated id when undefined', async () => {
      render(() => (
        <Drawer.Root>
          <Drawer.Trigger>Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup id={undefined} />
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));
      await settle();

      const trigger = screen.getByRole('button', { name: 'Open' });
      fireEvent.click(trigger);
      await settle();

      const popup = screen.getByRole('dialog');
      expect(popup.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
    });
  });

  it('keeps the parent nested state when a closed handle-backed nested drawer mounts', async () => {
    const handle = Drawer.createHandle();

    render(() => (
      <Drawer.Root open modal={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root open modal={false}>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup>Open child</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
              {/* Must come after the open sibling so its registration effect runs last. */}
              <Drawer.Root handle={handle} modal={false}>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup>Closed child</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const parentPopup = screen.getByTestId('parent-popup');
    await waitFor(() => {
      expect(parentPopup).toHaveAttribute('data-nested-drawer-open');
    });
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
  });

  it('defaults initial focus to the popup element', async () => {
    render(() => (
      <Drawer.Root>
        <Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <input aria-label="Field" />
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    fireEvent.click(screen.getByTestId('trigger'));
    await settle();

    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveFocus();
    });
  });

  it('leaves focus on the trigger when initial focus is disabled', async () => {
    render(() => (
      <Drawer.Root modal={false}>
        <Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup" initialFocus={false}>
              <input aria-label="Field" />
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    trigger.focus();
    fireEvent.click(trigger);
    await settle();
    await Promise.resolve();

    expect(screen.getByTestId('popup')).not.toHaveFocus();
  });

  it('stops composite navigation keys from escaping the popup', async () => {
    const handleKeyDown = vi.fn();
    render(() => (
      <div onKeyDown={handleKeyDown}>
        <Drawer.Root open modal={false}>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <input aria-label="Field" />
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    ));
    await settle();

    const field = screen.getByRole('textbox', { name: 'Field' });
    field.focus();
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(handleKeyDown).not.toHaveBeenCalled();

    fireEvent.keyDown(field, { key: 'a' });
    expect(handleKeyDown).toHaveBeenCalled();
  });

  it('marks nested drawers and parents with drawer-specific attributes', async () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root>
                <Drawer.Trigger data-testid="nested-trigger">Open nested</Drawer.Trigger>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="nested-popup" />
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const parentPopup = screen.getByTestId('parent-popup');
    expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');

    fireEvent.click(screen.getByTestId('nested-trigger'));
    await settle();

    const nestedPopup = screen.getByTestId('nested-popup');
    expect(nestedPopup).toHaveAttribute('data-nested');
    await waitFor(() => {
      expect(parentPopup).toHaveAttribute('data-nested-drawer-open');
    });
    // Drawer popups use drawer-specific nested state attributes.
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
  });

  describeConformance(
    (props) => <Drawer.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Drawer.Root open>
            <Drawer.Portal>
              <Drawer.Viewport>{node()}</Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
      },
    }),
  );

  it('does not throw when a popup render function produces no element', async () => {
    const popup = () => <Drawer.Popup render={() => null}>Drawer</Drawer.Popup>;

    await expect(
      renderUpstream(() => (
        <Drawer.Root open modal={false}>
          <Drawer.Portal>
            <Drawer.Viewport>{popup()}</Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      )),
    ).resolves.toBeDefined();
  });

  it.skipIf(isJSDOM)(
    'includes border size in frontmost height CSS variable for nested drawers',
    async () => {
      await renderUpstream(() => (
        <Drawer.Root open>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="parent-popup">
                <Drawer.Root open>
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup
                        data-testid="child-popup"
                        style={{
                          height: '100px',
                          'border-top': '2px solid transparent',
                          'border-bottom': '2px solid transparent',
                        }}
                      >
                        <div style={{ height: '10px' }}>Child drawer</div>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));

      const parentPopup = screen.getByTestId('parent-popup');
      const childPopup = screen.getByTestId('child-popup');

      await waitFor(() => {
        expect(parentPopup.style.getPropertyValue('--drawer-frontmost-height')).toBe(
          `${childPopup.offsetHeight}px`,
        );
      });
      expect(childPopup.offsetHeight).toBeGreaterThan(childPopup.scrollHeight);
    },
  );

  it('clears parent nested drawer state as soon as a nested drawer closes', async () => {
    await renderUpstream(() => (
      <Drawer.Root open modal={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root modal={false}>
                <Drawer.Trigger>Open nested drawer</Drawer.Trigger>
                <Drawer.Portal keepMounted>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-popup">
                      <Drawer.Close>Close nested drawer</Drawer.Close>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const parentPopup = screen.getByTestId('parent-popup');
    const childPopup = screen.getByTestId('child-popup');

    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');

    await act(async () => {
      screen.getByRole('button', { name: 'Open nested drawer' }).click();
    });

    await waitFor(() => {
      expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    });
    expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');

    await act(async () => {
      screen.getByRole('button', { name: 'Close nested drawer' }).click();
    });

    expect(childPopup).toBeInTheDocument();
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');
  });

  it.skipIf(isJSDOM)(
    'clears parent nested drawer state when a nested drawer starts closing before unmount',
    async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        @keyframes test-drawer-exit {
          to {
            opacity: 0;
          }
        }

        .animation-test-child-popup[data-ending-style] {
          animation: test-drawer-exit 100ms;
        }
      `;

      try {
        await renderUpstream(() => (
          <div>
            {}
            <style innerHTML={style} />
            <Drawer.Root open modal={false}>
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="parent-popup">
                    <Drawer.Root defaultOpen modal={false}>
                      <Drawer.Portal>
                        <Drawer.Viewport>
                          <Drawer.Popup
                            className="animation-test-child-popup"
                            data-testid="child-popup"
                          >
                            <Drawer.Close>Close nested drawer</Drawer.Close>
                          </Drawer.Popup>
                        </Drawer.Viewport>
                      </Drawer.Portal>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </div>
        ));

        const parentPopup = screen.getByTestId('parent-popup');

        await waitFor(() => {
          expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
        });
        expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');

        await act(async () => {
          screen.getByRole('button', { name: 'Close nested drawer' }).click();
        });

        await waitFor(() => {
          expect(screen.getByTestId('child-popup')).toHaveAttribute('data-ending-style');
        });
        expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
        expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');

        await waitFor(() => {
          expect(screen.queryByTestId('child-popup')).toBeNull();
        });
      } finally {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
      }
    },
  );

  // Solid has no React.captureOwnerStack. The development warning is exercised above.
  it.todo('warns without relying on React owner-stack support');

  it('applies a negative snap point offset to upward drawers', async () => {
    await renderUpstream(() => (
      <Drawer.Root
        defaultSnapPoint="100px"
        open
        modal={false}
        snapPoints={['100px', '300px']}
        swipeDirection="up"
      >
        <Drawer.Portal>
          <Drawer.Viewport ref={(element) => setHeight(element, () => 400)}>
            <Drawer.Popup data-testid="popup" ref={(element) => setHeight(element, () => 300)}>
              Drawer
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    await waitFor(() => {
      expect(screen.getByTestId('popup').style.getPropertyValue('--drawer-snap-point-offset')).toBe(
        '-200px',
      );
    });
    expect(screen.getByTestId('popup')).toHaveAttribute('data-swipe-direction', 'up');
  });

  it('keeps the last measured popup height while nested content stretches it', async () => {
    const resizeCallbacks: ResizeObserverCallback[] = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;
    let popupHeight = 100;

    globalThis.ResizeObserver = class ResizeObserverStub {
      constructor(callback: ResizeObserverCallback) {
        resizeCallbacks.push(callback);
      }

      observe() {}
      unobserve() {}
      disconnect() {}
    };

    try {
      const { user } = await renderUpstream(() => (
        <Drawer.Root open modal={false}>
          <PopupHeightProbe />
          <Drawer.Portal>
            <Drawer.Viewport ref={(element) => setHeight(element, () => 400)}>
              <Drawer.Popup ref={(element) => setHeight(element, () => popupHeight)}>
                Drawer
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));

      await waitFor(() => {
        expect(screen.getByTestId('popup-height').textContent).toBe('100');
      });

      await user.click(screen.getByRole('button', { name: 'Report nested height' }));
      popupHeight = 150;
      await act(async () => {
        resizeCallbacks.forEach((callback) => callback([], {} as ResizeObserver));
      });

      expect(screen.getByTestId('popup-height').textContent).toBe('100');
    } finally {
      globalThis.ResizeObserver = OriginalResizeObserver;
    }
  });

  it('ignores a queued measurement after the popup unmounts', async () => {
    const resizeCallbacks: ResizeObserverCallback[] = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;

    globalThis.ResizeObserver = class ResizeObserverStub {
      constructor(callback: ResizeObserverCallback) {
        resizeCallbacks.push(callback);
      }

      observe() {}
      unobserve() {}
      disconnect() {}
    };

    function TestCase(props: { showPopup: boolean }) {
      return (
        <Drawer.Root open modal={false}>
          <Drawer.Portal>
            <Drawer.Viewport>
              {props.showPopup && <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>}
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      );
    }

    try {
      const { setProps } = await renderWithProps(renderUpstream, TestCase, { showPopup: true });
      expect(screen.getByTestId('popup')).toBeVisible();
      const callbacks = resizeCallbacks.slice();

      await setProps({ showPopup: false });
      expect(screen.queryByTestId('popup')).toBe(null);

      await expect(
        act(async () => {
          callbacks.forEach((callback) => callback([], {} as ResizeObserver));
        }),
      ).resolves.toBeUndefined();
    } finally {
      globalThis.ResizeObserver = OriginalResizeObserver;
    }
  });

  it('reports nested presence and frontmost height before passive effects', async () => {
    let passiveEffectFlushed = false;
    let heightReportedBeforePassiveEffect: boolean | null = null;
    let presenceReportedBeforePassiveEffect: boolean | null = null;
    const patchedDrawerContexts = new WeakSet<object>();

    function ChildDrawerMethodProbe() {
      const context = useDrawerRootContext();

      if (!patchedDrawerContexts.has(context)) {
        patchedDrawerContexts.add(context);
        const notifyParentFrontmostHeight = context.notifyParentFrontmostHeight;
        const notifyParentHasNestedDrawer = context.notifyParentHasNestedDrawer;

        context.notifyParentFrontmostHeight = (height) => {
          if (height > 0 && heightReportedBeforePassiveEffect === null) {
            heightReportedBeforePassiveEffect = !passiveEffectFlushed;
          }
          notifyParentFrontmostHeight?.(height);
        };
        context.notifyParentHasNestedDrawer = (present) => {
          if (present && presenceReportedBeforePassiveEffect === null) {
            presenceReportedBeforePassiveEffect = !passiveEffectFlushed;
          }
          notifyParentHasNestedDrawer?.(present);
        };
      }

      return null;
    }

    function PopupPhaseBoundary() {
      // Measure the phase of the popup update that observes the committed open state.
      const open = useDialogRootContext().useState('open');
      createEffect(open, (isOpen) => {
        if (isOpen) {
          passiveEffectFlushed = true;
        }
      });
      return null;
    }

    function TestCase(props: { childOpen: boolean }) {
      return (
        <>
          <Drawer.Root defaultOpen modal={false}>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="parent-popup">
                  <Drawer.Root open={props.childOpen} modal={false}>
                    <ChildDrawerMethodProbe />
                    <Drawer.Portal keepMounted>
                      <Drawer.Viewport>
                        <Drawer.Popup
                          initialFocus={false}
                          ref={(element) => {
                            if (element) {
                              Object.defineProperty(element, 'offsetHeight', {
                                configurable: true,
                                value: 100,
                              });
                            }
                          }}
                        >
                          <PopupPhaseBoundary />
                          Child drawer
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, TestCase, { childOpen: false });

    await setProps({ childOpen: true });

    expect(heightReportedBeforePassiveEffect).toBe(true);
    expect(presenceReportedBeforePassiveEffect).toBe(true);
    const parentPopup = screen.getByTestId('parent-popup');
    expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');
    expect(parentPopup.style.getPropertyValue('--drawer-frontmost-height')).toBe('100px');
  });

  it('does not treat dialogs inside nested drawers as nested drawers', async () => {
    await renderUpstream(() => (
      <Drawer.Root open modal={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root open modal={false}>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-popup">
                      <Dialog.Root modal={false}>
                        <Dialog.Trigger>Open dialog</Dialog.Trigger>
                        <Dialog.Portal>
                          <Dialog.Popup data-testid="dialog-popup">Dialog</Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const parentPopup = screen.getByTestId('parent-popup');
    const childPopup = screen.getByTestId('child-popup');
    const observedNestedDrawerCounts = [parentPopup.style.getPropertyValue('--nested-drawers')];

    const observer = new MutationObserver(() => {
      observedNestedDrawerCounts.push(parentPopup.style.getPropertyValue('--nested-drawers'));
    });

    observer.observe(parentPopup, {
      attributeFilter: ['style'],
      attributes: true,
    });

    await waitFor(() => {
      expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    });
    expect(childPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(childPopup).not.toHaveAttribute('data-nested-drawer-open');

    await act(async () => {
      screen.getByRole('button', { name: 'Open dialog' }).click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('dialog-popup')).toBeVisible();
    });
    await waitFor(() => {
      expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    });
    expect(childPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(childPopup).not.toHaveAttribute('data-nested-drawer-open');

    observer.disconnect();

    expect(observedNestedDrawerCounts).not.toContain('2');
  });

  it('does not treat alert dialogs inside nested drawers as nested drawers', async () => {
    await renderUpstream(() => (
      <Drawer.Root open modal={false}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root open modal={false}>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-popup">
                      <AlertDialog.Root>
                        <AlertDialog.Trigger>Open alert dialog</AlertDialog.Trigger>
                        <AlertDialog.Portal>
                          <AlertDialog.Popup data-testid="alert-dialog-popup">
                            Alert dialog
                            <AlertDialog.Close>Close alert dialog</AlertDialog.Close>
                          </AlertDialog.Popup>
                        </AlertDialog.Portal>
                      </AlertDialog.Root>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const parentPopup = screen.getByTestId('parent-popup');
    const childPopup = screen.getByTestId('child-popup');
    const observedNestedDrawerCounts = [parentPopup.style.getPropertyValue('--nested-drawers')];

    const observer = new MutationObserver(() => {
      observedNestedDrawerCounts.push(parentPopup.style.getPropertyValue('--nested-drawers'));
    });

    observer.observe(parentPopup, {
      attributeFilter: ['style'],
      attributes: true,
    });

    await waitFor(() => {
      expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    });
    expect(childPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(childPopup).not.toHaveAttribute('data-nested-drawer-open');

    await act(async () => {
      screen.getByRole('button', { name: 'Open alert dialog' }).click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('alert-dialog-popup')).toBeVisible();
    });
    await waitFor(() => {
      expect(parentPopup.style.getPropertyValue('--nested-drawers')).toBe('1');
    });
    expect(childPopup.style.getPropertyValue('--nested-drawers')).toBe('0');
    expect(childPopup).not.toHaveAttribute('data-nested-drawer-open');

    observer.disconnect();

    expect(observedNestedDrawerCounts).not.toContain('2');
  });

  it.skipIf(isJSDOM)('keeps a fixed height applied while a nested drawer closes', async () => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

    const style = `
        @keyframes test-drawer-exit {
          to {
            opacity: 0;
          }
        }

        .animation-test-parent-popup {
          height: var(--drawer-height, auto);
          overflow: hidden;
          transition: height 100ms linear;
        }

        .animation-test-parent-popup[data-nested-drawer-open] {
          height: var(--drawer-frontmost-height, var(--drawer-height));
        }

        .animation-test-parent-content {
          display: block;
          height: 160px;
        }

        .animation-test-child-content {
          display: block;
          height: 64px;
        }

        .animation-test-child-popup[data-ending-style] {
          animation: test-drawer-exit 100ms;
        }
      `;

    try {
      await renderUpstream(() => (
        <div>
          <style>{style}</style>
          <Drawer.Root open modal={false}>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup class="animation-test-parent-popup" data-testid="parent-popup">
                  <div class="animation-test-parent-content" />
                  <Drawer.Root modal={false}>
                    <Drawer.Trigger>Open nested drawer</Drawer.Trigger>
                    <Drawer.Portal>
                      <Drawer.Viewport>
                        <Drawer.Popup class="animation-test-child-popup" data-testid="child-popup">
                          <div class="animation-test-child-content" />
                          <Drawer.Close>Close nested drawer</Drawer.Close>
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </div>
      ));

      const parentPopup = screen.getByTestId('parent-popup');
      await act(async () => {
        screen.getByRole('button', { name: 'Open nested drawer' }).click();
      });

      await waitFor(() => {
        expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');
      });
      await waitFor(() => {
        expect(parentPopup.style.getPropertyValue('--drawer-height')).not.toBe('');
      });

      const mutations: Array<{ hasNested: boolean; drawerHeight: string }> = [];
      const observer = new MutationObserver(() => {
        mutations.push({
          hasNested: parentPopup.hasAttribute('data-nested-drawer-open'),
          drawerHeight: parentPopup.style.getPropertyValue('--drawer-height'),
        });
      });

      observer.observe(parentPopup, {
        attributeFilter: ['data-nested-drawer-open', 'style'],
        attributes: true,
      });

      await act(async () => {
        screen.getByRole('button', { name: 'Close nested drawer' }).click();
      });

      await waitFor(() => {
        expect(screen.getByTestId('child-popup')).toHaveAttribute('data-ending-style');
      });
      await waitFor(() => {
        expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');
      });
      await waitFor(() => {
        expect(parentPopup.style.getPropertyValue('--drawer-height')).not.toBe('');
      });
      await waitFor(() => {
        expect(
          mutations.some((mutation) => !mutation.hasNested && mutation.drawerHeight !== ''),
        ).toBe(true);
      });

      observer.disconnect();

      await waitFor(() => {
        expect(screen.queryByTestId('child-popup')).toBeNull();
      });
    } finally {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
    }
  });

  it.skipIf(isJSDOM)(
    'restores a fixed height before nested state when reopening a nested drawer',
    async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        .animation-test-parent-popup {
          height: var(--drawer-height, auto);
          overflow: hidden;
          transition: height 100ms linear;
        }

        .animation-test-parent-popup[data-nested-drawer-open] {
          height: var(--drawer-frontmost-height, var(--drawer-height));
        }

        .animation-test-parent-content {
          display: block;
          height: 160px;
        }

        .animation-test-child-content {
          display: block;
          height: 64px;
        }
      `;

      try {
        await renderUpstream(() => (
          <div>
            <style>{style}</style>
            <Drawer.Root open modal={false}>
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup class="animation-test-parent-popup" data-testid="parent-popup">
                    <div class="animation-test-parent-content" />
                    <Drawer.Root modal={false}>
                      <Drawer.Trigger>Open nested drawer</Drawer.Trigger>
                      <Drawer.Portal>
                        <Drawer.Viewport>
                          <Drawer.Popup data-testid="child-popup">
                            <div class="animation-test-child-content" />
                            <Drawer.Close>Close nested drawer</Drawer.Close>
                          </Drawer.Popup>
                        </Drawer.Viewport>
                      </Drawer.Portal>
                    </Drawer.Root>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </div>
        ));

        const parentPopup = screen.getByTestId('parent-popup');
        await act(async () => {
          screen.getByRole('button', { name: 'Open nested drawer' }).click();
        });

        await waitFor(() => {
          expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');
        });

        await act(async () => {
          screen.getByRole('button', { name: 'Close nested drawer' }).click();
        });

        await waitFor(() => {
          expect(parentPopup).not.toHaveAttribute('data-nested-drawer-open');
        });
        await waitFor(() => {
          expect(screen.queryByTestId('child-popup')).toBeNull();
        });

        const mutations: Array<{ hasNested: boolean; drawerHeight: string }> = [];
        const observer = new MutationObserver(() => {
          mutations.push({
            hasNested: parentPopup.hasAttribute('data-nested-drawer-open'),
            drawerHeight: parentPopup.style.getPropertyValue('--drawer-height'),
          });
        });

        observer.observe(parentPopup, {
          attributeFilter: ['data-nested-drawer-open', 'style'],
          attributes: true,
        });

        await act(async () => {
          screen.getByRole('button', { name: 'Open nested drawer' }).click();
        });

        await waitFor(() => {
          expect(parentPopup).toHaveAttribute('data-nested-drawer-open', '');
        });
        await waitFor(() => {
          expect(mutations.find((mutation) => mutation.hasNested)?.drawerHeight).not.toBe('');
        });
        observer.disconnect();
      } finally {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
      }
    },
  );
});

function setHeight(element: HTMLElement | null, getValue: () => number) {
  if (element) {
    Object.defineProperty(element, 'offsetHeight', { configurable: true, get: getValue });
  }
}

function PopupHeightProbe() {
  const context = useDrawerRootContext();

  return (
    <>
      <output data-testid="popup-height">{context.popupHeight()}</output>
      <button onClick={() => context.onNestedFrontmostHeightChange(200)}>
        Report nested height
      </button>
    </>
  );
}
