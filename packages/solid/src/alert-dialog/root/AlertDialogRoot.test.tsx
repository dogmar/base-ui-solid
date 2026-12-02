import {
  detachedTriggersConformanceTests,
  popupConformanceTests,
  dialogRootSharedTests,
  createRenderer,
  isJSDOM,
} from '#test-utils';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { AlertDialog } from '..';
import { REASONS } from '../../internals/reasons';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function outsideMousePress(target: Element) {
  fireEvent.pointerDown(target, { pointerType: 'mouse' });
  fireEvent.mouseDown(target);
  fireEvent.mouseUp(target);
  fireEvent.click(target, { detail: 1 });
}

function getInternalBackdrop(): Element | null {
  return document.querySelector('[data-base-ui-inert][role="presentation"]');
}

describe.skipIf(!isJSDOM)('<AlertDialog.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('opens on trigger click with role="alertdialog" and closes on close press', async () => {
    render(() => (
      <AlertDialog.Root>
        <AlertDialog.Trigger data-testid="trigger">Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup">
            <AlertDialog.Title>Title text</AlertDialog.Title>
            <AlertDialog.Description>Description text</AlertDialog.Description>
            <AlertDialog.Close data-testid="close">Close</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

    fireEvent.click(trigger);
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('role', 'alertdialog');
    expect(popup).toHaveAttribute('data-open');

    fireEvent.click(screen.getByTestId('close'));
    await settle();

    expect(screen.queryByTestId('popup')).toBeNull();
  });

  it('is always modal and renders an internal backdrop', async () => {
    render(() => (
      <AlertDialog.Root defaultOpen>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup" />
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));
    await settle();

    expect(getInternalBackdrop()).not.toBeNull();
  });

  it('does not close on outside press', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <AlertDialog.Root defaultOpen onOpenChange={handleOpenChange}>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup" />
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));
    await settle();

    outsideMousePress(getInternalBackdrop()!);
    await settle();

    expect(handleOpenChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('popup')).toBeInTheDocument();
  });

  it('closes on Escape with the escapeKey reason', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <AlertDialog.Root defaultOpen onOpenChange={handleOpenChange}>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup" />
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));
    await settle();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await settle();

    expect(handleOpenChange).toHaveBeenCalledTimes(1);
    expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
    expect(screen.queryByTestId('popup')).toBeNull();
  });

  it('supports controlled open', async () => {
    const [open, setOpen] = createSignal(false);
    render(() => (
      <AlertDialog.Root open={open()}>
        <AlertDialog.Portal>
          <AlertDialog.Popup data-testid="popup" />
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));
    await settle();

    expect(screen.queryByTestId('popup')).toBeNull();

    setOpen(true);
    await settle();
    expect(screen.getByTestId('popup')).toBeInTheDocument();

    setOpen(false);
    await settle();
    expect(screen.queryByTestId('popup')).toBeNull();
  });

  it('works with a detached trigger through a handle', async () => {
    const handle = AlertDialog.createHandle();
    render(() => (
      <>
        <AlertDialog.Trigger data-testid="trigger" handle={handle}>
          Open
        </AlertDialog.Trigger>
        <AlertDialog.Root handle={handle}>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="popup" />
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </>
    ));
    await settle();

    fireEvent.click(screen.getByTestId('trigger'));
    await settle();

    expect(screen.getByTestId('popup')).toBeInTheDocument();
  });

  it('ARIA attributes', async () => {
    await renderUpstream(() => (
      <AlertDialog.Root open>
        <AlertDialog.Trigger />
        <AlertDialog.Portal>
          <AlertDialog.Backdrop />
          <AlertDialog.Popup>
            <AlertDialog.Title>title text</AlertDialog.Title>
            <AlertDialog.Description>description text</AlertDialog.Description>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));

    const popup = screen.queryByRole('alertdialog');
    expect(popup).not.toBe(null);

    expect(screen.getByText('title text').getAttribute('id')).toBe(
      popup?.getAttribute('aria-labelledby'),
    );
    expect(screen.getByText('description text').getAttribute('id')).toBe(
      popup?.getAttribute('aria-describedby'),
    );
  });

  it('synchronizes trigger ARIA attributes when initially open with a handle', async () => {
    const handle = AlertDialog.createHandle();

    await renderUpstream(() => (
      <AlertDialog.Root handle={handle} defaultOpen defaultTriggerId="trigger">
        <AlertDialog.Trigger id="trigger">Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Popup>Dialog</AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));

    const trigger = screen.getByText('Open');
    const popup = screen.getByRole('alertdialog');

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'));
  });

  it('does not re-render inactive detached triggers when the popup opens and closes', async () => {
    const handle = AlertDialog.createHandle();
    const bystander = { renders: 0 };

    const { user } = await renderUpstream(() => (
      <div>
        <AlertDialog.Trigger handle={handle} id="trigger-1">
          Trigger 1
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          handle={handle}
          id="trigger-2"
          render={(props) => {
            bystander.renders += 1;
            return <button {...props} />;
          }}
        >
          Trigger 2
        </AlertDialog.Trigger>
        <AlertDialog.Root handle={handle}>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="popup">
              <AlertDialog.Close>Close</AlertDialog.Close>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </div>
    ));

    const trigger = screen.getByRole('button', { name: 'Trigger 1' });

    async function openAndClose() {
      await user.click(trigger);
      expect(await screen.findByTestId('popup')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await user.click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null);
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    }

    bystander.renders = 0;
    await openAndClose();
    await openAndClose();
    expect(bystander.renders).toBe(0);
  });

  it('renders a viewport', async () => {
    await renderUpstream(() => (
      <AlertDialog.Root open>
        <AlertDialog.Portal>
          <AlertDialog.Viewport data-testid="viewport">
            <AlertDialog.Popup>Dialog</AlertDialog.Popup>
          </AlertDialog.Viewport>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ));

    expect(screen.getByTestId('viewport')).toContain(screen.getByRole('alertdialog'));
  });

  describe('prop: onOpenChange', () => {
    it('does not close when the backdrop is clicked', async () => {
      const handleOpenChange = vi.fn();

      const { user } = await renderUpstream(() => (
        <AlertDialog.Root defaultOpen onOpenChange={handleOpenChange}>
          <AlertDialog.Trigger>Open</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Popup>
              <AlertDialog.Close>Close</AlertDialog.Close>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ));

      await user.click(screen.getByRole('presentation', { hidden: true }));

      expect(handleOpenChange.mock.calls.length).toBe(0);
      expect(screen.queryByRole('alertdialog')).not.toBe(null);
    });
  });

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('modality', () => {
      it('makes other interactive elements on the page inert when a modal dialog is open', async () => {
        await renderUpstream(() => (
          <AlertDialog.Root defaultOpen>
            <AlertDialog.Trigger>Open Dialog</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Popup>
                <AlertDialog.Close>Close Dialog</AlertDialog.Close>
              </AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        ));

        expect(screen.getByRole('presentation', { hidden: true })).not.toBe(null);
      });
    });
  });
});

dialogRootSharedTests({
  parts: AlertDialog,
  popupRole: 'alertdialog',
  render: createRenderer().render,
});

popupConformanceTests({
  createComponent: (props) => (
    <AlertDialog.Root {...props.root}>
      <AlertDialog.Trigger {...props.trigger}>Open dialog</AlertDialog.Trigger>
      <AlertDialog.Portal {...props.portal}>
        <AlertDialog.Popup {...props.popup}>Dialog</AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'click',
  expectedPopupRole: 'alertdialog',
  expectedAriaHasPopupValue: 'dialog',
});

detachedTriggersConformanceTests({
  render: createRenderer().render,
  createHandle: AlertDialog.createHandle,
  Root: AlertDialog.Root,
  Trigger: AlertDialog.Trigger,
  Portal: AlertDialog.Portal,
  Popup: AlertDialog.Popup,
  Close: AlertDialog.Close,
  openInteractions: ['click'],
  ariaExpanded: true,
  throwOnMissingTrigger: false,
});
