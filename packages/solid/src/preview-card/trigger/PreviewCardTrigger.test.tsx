import { createRenderer , describeConformance, isJSDOM } from '#test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { PreviewCard } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await settle();
}

describe.skipIf(!isJSDOM)('<PreviewCard.Trigger />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws a descriptive error when rendered without a root or a handle', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() => render(() => <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>)).toThrow(
        'Base UI: <PreviewCard.Trigger> must be either used within a <PreviewCard.Root> component or provided with a handle.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('renders an anchor element', async () => {
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#" data-testid="trigger">
          Link
        </PreviewCard.Trigger>
      </PreviewCard.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('A');
    expect(trigger).toHaveAttribute('href', '#');
  });

  it('applies data-popup-open while the preview card is open', async () => {
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#" data-testid="trigger" delay={0} closeDelay={0}>
          Link
        </PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner>
            <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).not.toHaveAttribute('data-popup-open');

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);
    await tick(0);

    expect(screen.getByTestId('popup')).toBeInTheDocument();
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-popup-open');
  });

  describeConformance(
    (props) => <PreviewCard.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLAnchorElement,
      render(node) {
        return render(() => <PreviewCard.Root open>{node()}</PreviewCard.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('throws without PreviewCard.Root or a handle', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(renderUpstream(() => <PreviewCard.Trigger />)).rejects.toThrow(
        'Base UI: <PreviewCard.Trigger> must be either used within a <PreviewCard.Root> component or provided with a handle.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe.skipIf(!isJSDOM)('<PreviewCard.Trigger /> with real timers', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('stays closed when focus returns to the trigger after leaving the window, once the card has unmounted', async () => {
    const user = userEvent.setup();
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#" delay={0}>
          Trigger
        </PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner>
            <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ));
    await settle();
    const trigger = screen.getByRole('link', { name: 'Trigger' });

    await user.keyboard('[Tab]');
    expect(trigger).toHaveFocus();
    await waitFor(() => {
      expect(screen.queryByTestId('popup')).not.toBe(null);
    });

    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(screen.queryByTestId('popup')).toBe(null);
    });

    // Leaving the window blurs the trigger, then the window, while the trigger stays the active
    // element; coming back focuses the window, then the trigger. The focus hook listens with
    // `focusin`/`focusout` semantics (PORTING.md rule 10a).
    fireEvent.blur(trigger);
    fireEvent.focusOut(trigger);
    fireEvent.blur(window);
    fireEvent.focus(window);
    fireEvent.focus(trigger);
    fireEvent.focusIn(trigger);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    await settle();

    expect(screen.queryByTestId('popup')).toBe(null);
  });
});
