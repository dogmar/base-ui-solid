import { createSignal, flush } from 'solid-js';
import { Menu } from '@base-ui/solid/menu';
import { Popover } from '@base-ui/solid/popover';
import { Select } from '@base-ui/solid/select';
import {
  act,
  flushMicrotasks,
  captureRenderError,
  popupFocusPropsTests,
  createRenderer,
  describeConformance,
  isJSDOM,
} from '#test-utils';

import { AlertDialog } from '@base-ui/solid/alert-dialog';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { JSX } from '@solidjs/web';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';

import { Dialog } from '..';

import type { DialogPopup } from './DialogPopup';

import { createRef } from '../../solid-utils/refs';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Dialog.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when rendered outside <Dialog.Root>', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await captureRenderError(() => <Dialog.Popup />)).toThrow(
      /DialogRootContext is missing|<Dialog.Portal> is missing/,
    );
    spy.mockRestore();
  });

  describe('prop: keepMounted', () => {
    it('keeps the dialog mounted in the DOM when the portal has keepMounted=true', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal keepMounted>
            <Dialog.Popup data-testid="popup" />
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toBeInTheDocument();
      expect(popup).toHaveAttribute('hidden');
      expect(popup).toHaveAttribute('data-closed');

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      expect(popup).not.toHaveAttribute('hidden');
      expect(popup).toHaveAttribute('data-open');
    });

    it('does not keep the dialog mounted when keepMounted is not set', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup" />
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      expect(screen.queryByTestId('popup')).toBeNull();
    });

    it('should keep the dialog mounted when keepMounted=true', async () => {
      await renderUpstream(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal keepMounted>
            <Dialog.Popup />
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByRole('dialog', { hidden: true })).toBeInaccessible();
    });

    it.each([
      { name: 'false', keepMounted: false },
      { name: 'undefined', keepMounted: undefined },
    ])('should not keep the dialog mounted when keepMounted=$name', async ({ keepMounted }) => {
      await renderUpstream(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal keepMounted={keepMounted}>
            <Dialog.Popup />
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.queryByRole('dialog', { hidden: true })).toBe(null);
    });
  });

  describe('ARIA attributes', () => {
    it('renders role="dialog" and wires the title and description ids', async () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Dialog.Title data-testid="title">Title text</Dialog.Title>
              <Dialog.Description data-testid="description">Description text</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      const title = screen.getByTestId('title');
      const description = screen.getByTestId('description');

      expect(popup).toHaveAttribute('role', 'dialog');
      expect(popup.getAttribute('aria-labelledby')).toBe(title.id);
      expect(popup.getAttribute('aria-describedby')).toBe(description.id);
    });

    it('removes aria-labelledby and aria-describedby when the parts unmount', async () => {
      const [showParts, setShowParts] = (await import('solid-js')).createSignal(true);
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              {showParts() ? <Dialog.Title>Title text</Dialog.Title> : null}
              {showParts() ? <Dialog.Description>Description text</Dialog.Description> : null}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('aria-labelledby');

      setShowParts(false);
      await settle();

      expect(popup).not.toHaveAttribute('aria-labelledby');
      expect(popup).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('prop: initialFocus', () => {
    function TestDialog(props: {
      initialFocus?: DialogPopup.Props['initialFocus'];
      extraContent?: JSX.Element;
    }): JSX.Element {
      return (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup" initialFocus={props.initialFocus}>
              <input data-testid="first-input" />
              <input data-testid="second-input" />
              {props.extraContent}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    it('focuses the first focusable element within the popup by default', async () => {
      render(() => <TestDialog />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('first-input')).toHaveFocus();
      });
    });

    it('focuses the element provided as a ref when open', async () => {
      const inputRef = createRef<HTMLInputElement>();
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup initialFocus={inputRef}>
              <input data-testid="first-input" />
              <input
                data-testid="second-input"
                ref={(el) => {
                  inputRef.current = el;
                }}
              />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('second-input')).toHaveFocus();
      });
    });

    it('focuses the element returned by the function when open', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              initialFocus={() =>
                document.querySelector<HTMLElement>('[data-testid="second-input"]')
              }
            >
              <input data-testid="first-input" />
              <input data-testid="second-input" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('second-input')).toHaveFocus();
      });
    });

    it('does not move focus when initialFocus is false', async () => {
      render(() => <TestDialog initialFocus={false} />);
      await settle();

      const trigger = screen.getByTestId('trigger');
      trigger.focus();
      fireEvent.click(trigger);
      await settle();
      await Promise.resolve();

      expect(screen.getByTestId('first-input')).not.toHaveFocus();
    });

    it('focuses the popup itself rather than inner content when opened by touch', async () => {
      await renderUpstream(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <input data-testid="input" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      const trigger = screen.getByText('Open');
      fireEvent.pointerDown(trigger, { pointerType: 'touch' });
      fireEvent.click(trigger, { detail: 1 });

      // On touch the default focuses the popup to avoid opening the virtual keyboard.
      await waitFor(() => {
        expect(screen.getByTestId('dialog')).toHaveFocus();
      });
      expect(screen.getByTestId('input')).not.toHaveFocus();
    });
  });

  describe('prop: finalFocus', () => {
    it('focuses the trigger by default when closed', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close data-testid="close">Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      fireEvent.click(screen.getByTestId('close'));
      await settle();

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });

    it('focuses the element provided to the prop when closed', async () => {
      const finalRef = createRef<HTMLButtonElement>();
      render(() => (
        <>
          <button
            data-testid="final"
            ref={(el) => {
              finalRef.current = el;
            }}
          >
            Final
          </button>
          <Dialog.Root>
            <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup finalFocus={finalRef}>
                <Dialog.Close data-testid="close">Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      fireEvent.click(screen.getByTestId('close'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('final')).toHaveFocus();
      });
    });

    it('respects finalFocus when initialFocus points outside the popup', async () => {
      function TestComponent() {
        const initialRef = createRef<HTMLInputElement>(null);
        const finalRef = createRef<HTMLInputElement>(null);
        return (
          <div>
            <input
              data-testid="initial-outside"
              ref={(element) => {
                initialRef.current = element;
              }}
            />
            <Dialog.Root>
              <Dialog.Backdrop />
              <Dialog.Trigger>Open</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup initialFocus={initialRef} finalFocus={finalRef}>
                  <Dialog.Close>Close</Dialog.Close>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
            <input
              data-testid="final-outside"
              ref={(element) => {
                finalRef.current = element;
              }}
            />
          </div>
        );
      }

      const { user } = await renderUpstream(() => <TestComponent />);

      await user.click(screen.getByText('Open'));

      await waitFor(() => {
        expect(screen.getByTestId('initial-outside')).toHaveFocus();
      });

      await user.click(screen.getByText('Close'));

      await waitFor(() => {
        expect(screen.getByTestId('final-outside')).toHaveFocus();
      });
    });

    it('moves final focus to trigger if initialFocus points outside the popup and finalFocus is not specified', async () => {
      function TestComponent() {
        const initialRef = createRef<HTMLInputElement>(null);
        const finalRef = createRef<HTMLInputElement>(null);
        return (
          <div>
            <input
              data-testid="initial-outside"
              ref={(element) => {
                initialRef.current = element;
              }}
            />
            <Dialog.Root>
              <Dialog.Backdrop />
              <Dialog.Trigger>Open</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup initialFocus={initialRef}>
                  <Dialog.Close>Close</Dialog.Close>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
            <input
              data-testid="final-outside"
              ref={(element) => {
                finalRef.current = element;
              }}
            />
          </div>
        );
      }

      const { user } = await renderUpstream(() => <TestComponent />);

      await user.click(screen.getByText('Open'));

      await waitFor(() => {
        expect(screen.getByTestId('initial-outside')).toHaveFocus();
      });

      await user.click(screen.getByText('Close'));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
      });
    });
  });

  describeConformance(
    (props) => <Dialog.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) => {
        return render(() => (
          <Dialog.Root open modal={false}>
            <Dialog.Portal>{node()}</Dialog.Portal>
          </Dialog.Root>
        ));
      },
    }),
  );

  describe('prop: id', () => {
    it.each([
      {
        name: 'Dialog',
        role: 'dialog',
        element: (
          <Dialog.Root>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup id={undefined} />
            </Dialog.Portal>
          </Dialog.Root>
        ),
      },
      {
        name: 'AlertDialog',
        role: 'alertdialog',
        element: (
          <AlertDialog.Root>
            <AlertDialog.Trigger>Open</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Popup id={undefined} />
            </AlertDialog.Portal>
          </AlertDialog.Root>
        ),
      },
    ])('keeps the generated id when undefined ($name)', async ({ role, element }) => {
      const { user } = await renderUpstream(() => element);

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const popup = await screen.findByRole(role);
      expect(popup.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
    });
  });

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('display: contents ancestors', () => {
      it('keeps initial focus working when the popup is wrapped by a display: contents ancestor', async () => {
        const { user } = await renderUpstream(() => (
          <div>
            <button data-testid="outside-before">Outside before</button>
            <Dialog.Root modal={false}>
              <Dialog.Trigger>Open</Dialog.Trigger>
              <Dialog.Portal>
                <form style={{ display: 'contents' }}>
                  <Dialog.Popup data-testid="dialog-popup">
                    <input data-testid="dialog-input" />
                    <button type="button">Close</button>
                  </Dialog.Popup>
                </form>
              </Dialog.Portal>
            </Dialog.Root>
            <button data-testid="outside-after">Outside after</button>
          </div>
        ));

        await user.click(screen.getByText('Open'));

        await waitFor(() => {
          expect(screen.getByTestId('dialog-input')).toHaveFocus();
        });
      });

      it('keeps trap-focus tab cycling inside the popup when wrapped by a display: contents ancestor', async () => {
        const { user } = await renderUpstream(() => (
          <div>
            <button data-testid="outside-before">Outside before</button>
            <Dialog.Root defaultOpen modal="trap-focus">
              <Dialog.Portal>
                <form style={{ display: 'contents' }}>
                  <Dialog.Popup data-testid="dialog-popup">
                    <input data-testid="first-input" />
                    <button type="button" data-testid="second-button">
                      Second
                    </button>
                  </Dialog.Popup>
                </form>
              </Dialog.Portal>
            </Dialog.Root>
            <button data-testid="outside-after">Outside after</button>
          </div>
        ));

        const popup = screen.getByTestId('dialog-popup');

        await waitFor(() => {
          expect(screen.getByTestId('first-input')).toHaveFocus();
        });

        await user.keyboard('[Tab]');
        expect(screen.getByTestId('second-button')).toHaveFocus();

        await user.keyboard('[Tab]');
        await waitFor(() => {
          expect(screen.getByTestId('first-input')).toHaveFocus();
        });
        expect(screen.getByTestId('outside-before')).not.toHaveFocus();
        expect(screen.getByTestId('outside-after')).not.toHaveFocus();

        await user.keyboard('[ShiftLeft>][Tab][/ShiftLeft]');
        await waitFor(() => {
          expect(screen.getByTestId('second-button')).toHaveFocus();
        });
        expect(popup.contains(document.activeElement)).toBe(true);
      });
    });

    describe('nested dialog count', () => {
      it('provides the number of open nested dialogs as a CSS variable', async () => {
        const { user } = await renderUpstream(() => (
          <Dialog.Root>
            <Dialog.Trigger>Trigger 0</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup0">
                <Dialog.Root>
                  <Dialog.Trigger>Trigger 1</Dialog.Trigger>
                  <Dialog.Portal>
                    <Dialog.Popup data-testid="popup1">
                      <Dialog.Root>
                        <Dialog.Trigger>Trigger 2</Dialog.Trigger>
                        <Dialog.Portal>
                          <Dialog.Popup data-testid="popup2">
                            <Dialog.Close>Close 2</Dialog.Close>
                          </Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                      <Dialog.Close>Close 1</Dialog.Close>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ));

        await user.click(screen.getByRole('button', { name: 'Trigger 0' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup0')).not.toBe(null);
        });

        const computedStyles = getComputedStyle(screen.getByTestId('popup0'));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');

        await user.click(screen.getByRole('button', { name: 'Trigger 1' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup1')).not.toBe(null);
        });

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('1');

        await user.click(screen.getByRole('button', { name: 'Trigger 2' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup2')).not.toBe(null);
        });

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('2');

        await user.click(screen.getByRole('button', { name: 'Close 2' }));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('1');

        await user.click(screen.getByRole('button', { name: 'Close 1' }));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');
      });
    });
  });

  describe('style hooks', () => {
    it('adds the `nested` and `nested-dialog-open` style hooks if a dialog has a parent dialog', async () => {
      await renderUpstream(() => (
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog" />
            <Dialog.Root open>
              <Dialog.Portal>
                <Dialog.Popup data-testid="nested-dialog">
                  <Dialog.Root>
                    <Dialog.Portal>
                      <Dialog.Popup />
                    </Dialog.Portal>
                  </Dialog.Root>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      const parentDialog = screen.getByTestId('parent-dialog');
      const nestedDialog = screen.getByTestId('nested-dialog');

      expect(parentDialog).not.toHaveAttribute('data-nested');
      expect(nestedDialog).toHaveAttribute('data-nested');

      expect(parentDialog).toHaveAttribute('data-nested-dialog-open');
      expect(nestedDialog).not.toHaveAttribute('data-nested-dialog-open');
    });

    it('adds the `nested` and `nested-dialog-open` style hooks if a dialog has a parent alert dialog', async () => {
      await renderUpstream(() => (
        <AlertDialog.Root open>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="parent-dialog" />
            <Dialog.Root open>
              <Dialog.Portal>
                <Dialog.Popup data-testid="nested-dialog">
                  <Dialog.Root>
                    <Dialog.Portal>
                      <Dialog.Popup />
                    </Dialog.Portal>
                  </Dialog.Root>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ));

      const parentDialog = screen.getByTestId('parent-dialog');
      const nestedDialog = screen.getByTestId('nested-dialog');

      expect(parentDialog).not.toHaveAttribute('data-nested');
      expect(nestedDialog).toHaveAttribute('data-nested');

      expect(parentDialog).toHaveAttribute('data-nested-dialog-open');
      expect(nestedDialog).not.toHaveAttribute('data-nested-dialog-open');
    });
  });

  describe('return focus when opened from a popup item', () => {
    type Source = 'select' | 'keepMounted menu';

    function DialogFromItem(props: {
      source: Source;
      preventTriggerFocus?: boolean;
      keepMountedDialog?: boolean;
    }) {
      const [open, setOpen] = createSignal(false);
      return (
        <>
          {props.source === 'select' ? (
            <Select.Root>
              <Select.Trigger data-testid="source-trigger">Select</Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="custom" onClick={() => setOpen(true)}>
                      Custom
                    </Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          ) : (
            <Menu.Root>
              <Menu.Trigger
                data-testid="source-trigger"
                onMouseDown={
                  props.preventTriggerFocus ? (event) => event.preventDefault() : undefined
                }
              >
                Menu
              </Menu.Trigger>
              <Menu.Portal keepMounted>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item onClick={() => setOpen(true)}>Custom</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
          <Dialog.Root open={open()} onOpenChange={setOpen}>
            <Dialog.Portal keepMounted={props.keepMountedDialog}>
              <Dialog.Popup>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    it.each([
      { name: 'select', source: 'select' },
      { name: 'keepMounted menu', source: 'keepMounted menu' },
      { name: 'select (keepMounted dialog)', source: 'select', keepMountedDialog: true },
      // Safari and Firefox on macOS don't focus a pressed button.
      {
        name: 'keepMounted menu that pressing did not focus',
        source: 'keepMounted menu',
        preventTriggerFocus: true,
      },
    ] as const)('returns focus to the $name trigger', async ({ source, ...props }) => {
      const { user } = await renderUpstream(() => <DialogFromItem source={source} {...props} />);
      const sourceTrigger = screen.getByTestId('source-trigger');

      await user.click(sourceTrigger);
      await user.click(
        await screen.findByRole(source === 'select' ? 'option' : 'menuitem', { name: 'Custom' }),
      );

      const close = await screen.findByRole('button', { name: 'Close' });
      await waitFor(() => {
        expect(close).toHaveFocus();
      });

      await user.keyboard('[Escape]');

      await waitFor(() => {
        expect(sourceTrigger).toHaveFocus();
      });
    });
  });

  it('does not return focus to the trigger of a popover that opened by default', async () => {
    let openDialog = () => {};
    function App() {
      const [open, setOpen] = createSignal(false);
      openDialog = () => setOpen(true);
      return (
        <>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Tip</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <Popover.Close>Got it</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Dialog.Root open={open()} onOpenChange={setOpen}>
            <Dialog.Portal>
              <Dialog.Popup>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    const { user } = await renderUpstream(() => <App />);
    await user.click(await screen.findByRole('button', { name: 'Got it' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Got it' })).toBe(null);
    });
    await act(async () => (document.activeElement as HTMLElement).blur());

    await act(async () => openDialog());
    const close = await screen.findByRole('button', { name: 'Close' });
    await waitFor(() => {
      expect(close).toHaveFocus();
    });
    await user.keyboard('[Escape]');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBe(null);
    });
    await flushMicrotasks();
    expect(screen.getByRole('button', { name: 'Tip' })).not.toHaveFocus();
  });

  describe.skipIf(isJSDOM)('nested dialog count', () => {
    it('decrements the count when an open nested dialog is unmounted', async () => {
      function App() {
        const [showNested, setShowNested] = createSignal(true);
        return (
          <>
            <button onClick={() => setShowNested(!showNested())}>toggle</button>
            <Dialog.Root>
              <Dialog.Trigger>Trigger 0</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup data-testid="popup0">
                  {showNested() && (
                    <Dialog.Root>
                      <Dialog.Trigger>Trigger 1</Dialog.Trigger>
                      <Dialog.Portal>
                        <Dialog.Popup data-testid="popup1">
                          <Dialog.Close>Close 1</Dialog.Close>
                        </Dialog.Popup>
                      </Dialog.Portal>
                    </Dialog.Root>
                  )}
                  <Dialog.Close>Close 0</Dialog.Close>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'Trigger 0' }));

      await waitFor(() => {
        expect(screen.getByTestId('popup0')).not.toBe(null);
      });

      const computedStyles = getComputedStyle(screen.getByTestId('popup0'));

      expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');

      await user.click(screen.getByRole('button', { name: 'Trigger 1' }));

      await waitFor(() => {
        expect(screen.getByTestId('popup1')).not.toBe(null);
      });

      expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('1');

      await user.click(screen.getByRole('button', { name: 'toggle', hidden: true }));

      expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');
    });

    it('does not change the count when a closed nested dialog is unmounted', async () => {
      function App() {
        const [showNested, setShowNested] = createSignal(true);
        return (
          <Dialog.Root>
            <Dialog.Trigger>Trigger 0</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup0">
                {showNested() && (
                  <Dialog.Root>
                    <Dialog.Trigger />
                    <Dialog.Portal>
                      <Dialog.Popup />
                    </Dialog.Portal>
                  </Dialog.Root>
                )}
                <button onClick={() => setShowNested(!showNested())}>toggle</button>
                <Dialog.Close>Close 0</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'Trigger 0' }));

      await waitFor(() => {
        expect(screen.getByTestId('popup0')).not.toBe(null);
      });

      const computedStyles = getComputedStyle(screen.getByTestId('popup0'));

      expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');

      await user.click(screen.getByRole('button', { name: 'toggle' }));

      expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');
    });

    it('increments for nested alert dialog and decrements on close (cross-type)', async () => {
      const { user } = await renderUpstream(() => (
        <Dialog.Root>
          <Dialog.Trigger>Open Dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog">
              <AlertDialog.Root>
                <AlertDialog.Trigger>Open Alert</AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Popup data-testid="nested-alert">
                    <AlertDialog.Close>Close Alert</AlertDialog.Close>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
              <Dialog.Close>Close Dialog</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      await user.click(screen.getByRole('button', { name: 'Open Dialog' }));
      await waitFor(() => expect(screen.getByTestId('parent-dialog')).not.toBe(null));

      const parent = screen.getByTestId('parent-dialog');
      expect(getComputedStyle(parent).getPropertyValue('--nested-dialogs')).toBe('0');

      await user.click(screen.getByRole('button', { name: 'Open Alert' }));
      await waitFor(() => expect(screen.getByTestId('nested-alert')).not.toBe(null));
      await waitFor(() => {
        expect(getComputedStyle(parent).getPropertyValue('--nested-dialogs')).toBe('1');
      });

      await user.click(screen.getByRole('button', { name: 'Close Alert' }));
      await waitFor(() => {
        expect(getComputedStyle(parent).getPropertyValue('--nested-dialogs')).toBe('0');
      });
    });
  });
});

describe('modal focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Dialog.Root>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Popup {...focusProps}>
            {children}
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  });
});
describe('non-modal focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Dialog.Root modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup {...focusProps}>
            {children}
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  });
});
