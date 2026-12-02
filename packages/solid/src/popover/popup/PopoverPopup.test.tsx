import {
  captureRenderError,
  popupFocusPropsTests,
  createRenderer,
  describeConformance,
  isJSDOM,
} from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Popover.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a dialog role with the floating id', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('role', 'dialog');
    expect(popup.getAttribute('id')).not.toBeNull();
    expect(popup).toHaveAttribute('tabindex', '-1');
  });

  describe('prop: id', () => {
    it('uses a custom id for the popup and the trigger', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup" id="custom-popup" />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('id', 'custom-popup');
      expect(trigger).toHaveAttribute('aria-controls', 'custom-popup');
    });

    it('keeps the generated id when undefined', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup" id={undefined} />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
    });
  });

  it('is labelled by the title and described by the description', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">
              <Popover.Title data-testid="title">The title</Popover.Title>
              <Popover.Description data-testid="description">The description</Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    const title = screen.getByTestId('title');
    const description = screen.getByTestId('description');

    expect(title.tagName).toBe('H2');
    expect(description.tagName).toBe('P');
    expect(popup).toHaveAttribute('aria-labelledby', title.getAttribute('id')!);
    expect(popup).toHaveAttribute('aria-describedby', description.getAttribute('id')!);
  });

  it('removes the labelling ids when title and description unmount', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).not.toHaveAttribute('aria-labelledby');
    expect(popup).not.toHaveAttribute('aria-describedby');
  });

  it('applies transition status data attributes while open and closed', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('data-open');
    expect(popup).not.toHaveAttribute('data-closed');

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await settle();

    expect(popup).toHaveAttribute('data-closed');
    expect(popup).not.toHaveAttribute('data-open');
  });

  it('applies data-starting-style while opening with animations enabled', async () => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    fireEvent.click(screen.getByTestId('trigger'));
    flush();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('data-starting-style');
    expect(popup).toHaveAttribute('data-open');

    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describeConformance(
    (props) => <Popover.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Popover.Root open>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>{node()}</Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ));
      },
    }),
  );

  it('throws a descriptive error when rendered outside <Popover.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Popover.Popup />)).toThrow(
        'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <Popover.Positioner>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Popover.Root open>
            <Popover.Popup />
          </Popover.Root>
        )),
      ).toThrow(
        'Base UI: PopoverPositionerContext is missing. PopoverPositioner parts must be placed within <Popover.Positioner>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('should render the children', async () => {
    await renderUpstream(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));

    expect(screen.getByText('Content')).not.toBe(null);
  });
});

describe('focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup {...focusProps}>
              {children}
              <Popover.Close>Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ),
  });
});
