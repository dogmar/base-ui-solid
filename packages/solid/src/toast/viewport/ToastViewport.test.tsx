import { For, flush } from 'solid-js';
import {
  resetBrowserPointer,
  wait,
  captureRenderError,
  createRenderer,
  act,
  describeConformance,
  isJSDOM,
} from '#test-utils';
import { waitFor, fireEvent, render, screen, within } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Portal } from '@solidjs/web';
import userEvent from '@testing-library/user-event';
import { Toast } from '..';
import { List, Button } from '../utils/test-utils';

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

async function click(element: Element) {
  fireEvent.click(element);
  await settle();
}

describe('<Toast.Viewport />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it.skipIf(!isJSDOM)(
    'rebinds owner-document listeners once across empty store cycles',
    async () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const iframeWindow = iframe.contentWindow;
      const iframeDocument = iframe.contentDocument;
      if (!iframeWindow || !iframeDocument) {
        throw new Error('Expected iframe window and document.');
      }
      const iframeGlobal = iframeWindow as Window & typeof globalThis;

      const portalContainer = iframeDocument.createElement('div');
      iframeDocument.body.appendChild(portalContainer);
      const addWindowListener = vi.spyOn(iframeWindow, 'addEventListener');
      const removeWindowListener = vi.spyOn(iframeWindow, 'removeEventListener');
      const addDocumentListener = vi.spyOn(iframeDocument, 'addEventListener');
      const removeDocumentListener = vi.spyOn(iframeDocument, 'removeEventListener');
      const liveWindowListeners = (type: string) =>
        addWindowListener.mock.calls.filter((call) => call[0] === type).length -
        removeWindowListener.mock.calls.filter((call) => call[0] === type).length;

      function Controls() {
        const manager = Toast.useToastManager();
        return (
          <>
            <button type="button" onClick={() => manager.add({ title: 'title' })}>
              add alternate toast
            </button>
            <button type="button" onClick={() => manager.close(manager.toasts[0]?.id)}>
              close alternate toast
            </button>
          </>
        );
      }

      try {
        render(() => (
          <Toast.Provider timeout={0}>
            <Portal mount={portalContainer}>
              <Toast.Viewport data-testid="alternate-viewport">
                <List />
              </Toast.Viewport>
            </Portal>
            <Controls />
          </Toast.Provider>
        ));
        await settle();

        const add = screen.getByRole('button', { name: 'add alternate toast' });
        const close = screen.getByRole('button', { name: 'close alternate toast' });

        await click(add);
        expect(iframeDocument.querySelector('[data-testid="root"]')).not.toBe(null);

        expect(addWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
        expect(liveWindowListeners('blur')).toBe(1);
        expect(liveWindowListeners('focus')).toBe(1);
        expect(
          addDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(1);

        iframeWindow.dispatchEvent(new iframeGlobal.KeyboardEvent('keydown', { key: 'F6' }));
        await settle();
        expect(iframeDocument.activeElement).toBe(
          iframeDocument.querySelector('[data-testid="alternate-viewport"]'),
        );

        await click(close);
        expect(iframeDocument.querySelector('[data-testid="root"]')).toBe(null);
        expect(removeWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(
          1,
        );
        // Window focus tracking stays attached while the viewport is empty.
        expect(liveWindowListeners('blur')).toBe(1);
        expect(liveWindowListeners('focus')).toBe(1);
        expect(
          removeDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(1);

        await click(add);
        expect(iframeDocument.querySelector('[data-testid="root"]')).not.toBe(null);
        expect(addWindowListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(2);
        expect(liveWindowListeners('blur')).toBe(1);
        expect(liveWindowListeners('focus')).toBe(1);
        expect(
          addDocumentListener.mock.calls.filter(([type]) => type === 'pointerdown'),
        ).toHaveLength(2);
      } finally {
        addWindowListener.mockRestore();
        removeWindowListener.mockRestore();
        addDocumentListener.mockRestore();
        removeDocumentListener.mockRestore();
        iframe.remove();
      }
    },
  );

  it('throws a descriptive error when rendered outside <Toast.Provider>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Toast.Viewport />)).toThrow(
        'Base UI: useToastManager must be used within <Toast.Provider>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('gets focused when F6 is pressed', async () => {
    const user = userEvent.setup();

    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await user.click(button);
    await settle();
    await user.keyboard('{F6}');
    await settle();

    expect(screen.getByTestId('viewport')).toHaveFocus();
  });

  it('focuses first toast upon tab after viewport is focused', async () => {
    const user = userEvent.setup();

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await user.click(button);
    await settle();
    await user.keyboard('{F6}');
    await settle();
    await user.keyboard('{Tab}');
    await settle();

    expect(screen.getByTestId('root')).toHaveFocus();
  });

  it('returns focus to previous element when pressing shift+Tab on first toast', async () => {
    const user = userEvent.setup();

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await user.click(button);
    await settle();
    await user.keyboard('{F6}');
    await settle();
    await user.tab();
    await settle();
    await user.tab({ shift: true });
    await settle();

    expect(button).toHaveFocus();
  });

  it('returns focus to previous element when pressing shift+Tab on last toast', async () => {
    const user = userEvent.setup();

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await user.click(button);
    await settle();
    await user.click(button);
    await settle();

    await user.keyboard('{F6}');
    await settle();
    await user.tab(); // first toast
    await user.tab(); // first toast close button
    await user.tab(); // first toast action button
    await user.tab(); // last toast
    await user.tab(); // last toast close button
    await user.tab(); // last toast action button
    await user.tab();
    await settle();

    expect(button).toHaveFocus();
  });

  it('returns focus to previous element when F6 is pressed from inside the viewport', async () => {
    const user = userEvent.setup();
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await user.click(button);
    await settle();
    await user.keyboard('{F6}');
    await settle();
    await user.tab();
    await settle();
    expect(screen.getByTestId('root')).toHaveFocus();

    await user.keyboard('{F6}');
    await settle();

    expect(button).toHaveFocus();
  });

  it('keeps focus where the viewport moves it on F6 and returns it to the F6 origin', async () => {
    const user = userEvent.setup();
    const manager = Toast.createToastManager();
    const otherManager = Toast.createToastManager();
    render(() => (
      <>
        <button type="button">origin</button>
        <button type="button">other</button>
        <Toast.Provider toastManager={manager}>
          <Toast.Viewport
            onFocus={(event: FocusEvent) => {
              const currentTarget = event.currentTarget as HTMLElement;
              if (event.target === currentTarget) {
                currentTarget.querySelector<HTMLElement>('[data-testid="root"]')?.focus();
              }
            }}
          >
            <List />
          </Toast.Viewport>
        </Toast.Provider>
        <Toast.Provider toastManager={otherManager}>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      </>
    ));
    await settle();

    manager.add({ title: 'title' });
    await settle();
    // The other viewport's F6 listener is registered second, so it only acts if the first
    // listener leaves the press unhandled.
    otherManager.add({ title: 'other' });
    await settle();

    const origin = screen.getByRole('button', { name: 'origin' });
    origin.focus();
    await settle();

    await user.keyboard('{F6}');
    await settle();
    expect(screen.getAllByTestId('root')[0]).toHaveFocus();

    await user.tab({ shift: true });
    await settle();

    expect(origin).toHaveFocus();
  });

  it('returns focus to the F6 origin when focusing the viewport closes the last toast', async () => {
    const user = userEvent.setup();
    const manager = Toast.createToastManager();
    const otherManager = Toast.createToastManager();
    render(() => (
      <>
        <button type="button">origin</button>
        <Toast.Provider toastManager={manager}>
          <Toast.Viewport data-testid="viewport" onFocus={() => manager.close()}>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
        <Toast.Provider toastManager={otherManager}>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      </>
    ));
    await settle();

    manager.add({ title: 'title' });
    await settle();
    // The other viewport's F6 listener is registered second, so it only acts if the first
    // listener leaves the press unhandled.
    otherManager.add({ title: 'other' });
    await settle();

    const origin = screen.getByRole('button', { name: 'origin' });
    origin.focus();
    await settle();

    await user.keyboard('{F6}');
    await settle();

    expect(origin).toHaveFocus();
  });

  it('does not restore focus on an F6 press prevented by the consumer', async () => {
    const user = userEvent.setup();
    render(() => (
      <Toast.Provider>
        <Toast.Viewport
          data-testid="viewport"
          onKeyDown={(event: KeyboardEvent) => event.preventDefault()}
        >
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    await user.click(screen.getByRole('button', { name: 'add' }));
    await settle();
    await user.keyboard('{F6}');
    await settle();
    const viewport = screen.getByTestId('viewport');
    expect(viewport).toHaveFocus();

    await user.keyboard('{F6}');
    await settle();

    expect(viewport).toHaveFocus();
  });

  it('leaves F6 to the browser when the viewport was entered without F6', async () => {
    const user = userEvent.setup();
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    await user.click(screen.getByRole('button', { name: 'add' }));
    await settle();

    const root = screen.getByTestId('root');
    root.focus();
    await settle();

    expect(fireEvent.keyDown(root, { key: 'F6' })).toBe(true);
    expect(root).toHaveFocus();
  });

  it('leaves F6 to the browser when the viewport was entered without F6 after an earlier F6 visit', async () => {
    const user = userEvent.setup();
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await user.click(button);
    await settle();

    await user.keyboard('{F6}');
    await settle();
    expect(screen.getByTestId('viewport')).toHaveFocus();
    await user.tab({ shift: true });
    await settle();
    expect(button).toHaveFocus();

    const root = screen.getByTestId('root');
    root.focus();
    await settle();

    expect(fireEvent.keyDown(root, { key: 'F6' })).toBe(true);
    expect(root).toHaveFocus();
  });

  it('leaves F6 to the browser when the element focused before F6 was removed', async ({
    onTestFinished,
  }) => {
    const user = userEvent.setup();
    const manager = Toast.createToastManager();
    render(() => (
      <Toast.Provider toastManager={manager}>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
      </Toast.Provider>
    ));
    await settle();

    manager.add({ title: 'title' });
    await settle();

    const origin = document.createElement('button');
    document.body.appendChild(origin);
    onTestFinished(() => origin.remove());
    origin.focus();
    await settle();

    await user.keyboard('{F6}');
    await settle();
    expect(screen.getByTestId('viewport')).toHaveFocus();
    origin.remove();

    expect(fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'F6' })).toBe(true);
    expect(screen.getByTestId('viewport')).toHaveFocus();
  });

  it('ignores F6 while the viewport is empty', async () => {
    render(() => (
      <>
        <button type="button">page</button>
        <Toast.Provider>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      </>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'page' });
    button.focus();
    await settle();

    expect(fireEvent.keyDown(button, { key: 'F6' })).toBe(true);
    expect(button).toHaveFocus();
  });

  it.each([
    { name: 'with an F6 origin', enterWithF6: true },
    { name: 'without an F6 origin', enterWithF6: false },
  ])('handles F6 in the focused viewport $name before other providers', async ({ enterWithF6 }) => {
    const user = userEvent.setup();
    const firstManager = Toast.createToastManager();
    const secondManager = Toast.createToastManager();
    render(() => (
      <>
        <button type="button">origin</button>
        <Toast.Provider toastManager={firstManager}>
          <Toast.Viewport data-testid="first-viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
        <Toast.Provider toastManager={secondManager}>
          <Toast.Viewport data-testid="second-viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      </>
    ));
    await settle();
    const origin = screen.getByRole('button', { name: 'origin' });
    firstManager.add({ title: 'first' });
    await settle();
    secondManager.add({ title: 'second' });
    origin.focus();
    await settle();
    // The first viewport's global listener was registered first, so F6 enters it.
    const firstViewport = screen.getByTestId('first-viewport');
    if (enterWithF6) {
      await user.keyboard('{F6}');
    } else {
      firstViewport.focus();
    }
    await settle();
    expect(firstViewport).toHaveFocus();

    expect(fireEvent.keyDown(firstViewport, { key: 'F6' })).toBe(!enterWithF6);
    expect(enterWithF6 ? origin : firstViewport).toHaveFocus();
  });

  it('returns focus to the body on F6 when nothing had focus before entering', async () => {
    const user = userEvent.setup();
    const manager = Toast.createToastManager();
    render(() => (
      <Toast.Provider toastManager={manager}>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
      </Toast.Provider>
    ));
    await settle();

    manager.add({ title: 'title' });
    await settle();
    expect(document.activeElement).toBe(document.body);

    await user.keyboard('{F6}');
    await settle();
    await user.tab();
    await settle();
    expect(screen.getByTestId('root')).toHaveFocus();

    await user.keyboard('{F6}');
    await settle();

    expect(document.activeElement).toBe(document.body);
  });

  it('leaves shift+Tab to the browser on a viewport focused without F6 after an earlier F6 visit', async () => {
    const user = userEvent.setup();
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await user.click(button);
    await settle();

    await user.keyboard('{F6}');
    await settle();
    await user.tab({ shift: true });
    await settle();
    expect(button).toHaveFocus();

    const viewport = screen.getByTestId('viewport');
    viewport.focus();
    await settle();

    expect(fireEvent.keyDown(viewport, { key: 'Tab', shiftKey: true })).toBe(true);
  });

  it.each([
    { name: 'F6', exit: (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{F6}') },
    {
      name: 'shift+Tab',
      exit: (user: ReturnType<typeof userEvent.setup>) => user.tab({ shift: true }),
    },
  ])('returns focus to the page on $name after F6 with two providers', async ({ exit }) => {
    const user = userEvent.setup();
    const firstManager = Toast.createToastManager();
    const secondManager = Toast.createToastManager();
    render(() => (
      <>
        <Toast.Provider toastManager={firstManager}>
          <Toast.Viewport data-testid="first-viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
        <Toast.Provider toastManager={secondManager}>
          <Toast.Viewport data-testid="second-viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
        <button type="button">page</button>
      </>
    ));
    await settle();

    firstManager.add({ title: 'first' });
    secondManager.add({ title: 'second' });
    await settle();

    const button = screen.getByRole('button', { name: 'page' });
    button.focus();
    await settle();

    await user.keyboard('{F6}');
    await settle();
    expect([screen.getByTestId('first-viewport'), screen.getByTestId('second-viewport')]).toContain(
      document.activeElement,
    );

    await exit(user);
    await settle();

    expect(button).toHaveFocus();
  });

  it('removes expanded on mouseleave when focus-visible not inside', async () => {
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });

    await click(button);
    const viewport = screen.getByTestId('viewport');

    // Native `mouseenter`/`mouseleave` do not bubble, so hovering a toast is
    // simulated on the viewport element that carries the listeners.
    fireEvent.mouseEnter(viewport);
    await settle();
    expect(viewport).toHaveAttribute('data-expanded');

    fireEvent.mouseLeave(viewport);
    await settle();
    expect(viewport).not.toHaveAttribute('data-expanded');
  });

  it('collapses when the pointer moves away after the hovered toast was closed', async () => {
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await click(button);
    await click(button);
    const [hoveredRoot] = screen.getAllByTestId('root');
    const viewport = screen.getByTestId('viewport');

    // Native `mouseenter` does not bubble, so hovering a toast is simulated on the viewport.
    fireEvent.mouseEnter(viewport);
    await settle();
    expect(viewport).toHaveAttribute('data-expanded');

    fireEvent.click(within(hoveredRoot).getByRole('button', { name: 'close-press' }));
    await settle();
    await settle();
    expect(screen.getAllByTestId('root')).toHaveLength(1);

    // The closed toast was under the pointer, so no `mouseout` reaches the viewport. The next
    // pointer movement only produces a `mouseover` on whatever is now under the pointer.
    fireEvent.mouseOver(document.body);
    await settle();
    expect(viewport).not.toHaveAttribute('data-expanded');
  });

  it('keeps expanded on mouseleave when focus-visible is inside', async () => {
    const user = userEvent.setup();

    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await user.click(button);
    await settle();
    const viewport = screen.getByTestId('viewport');

    await user.keyboard('{F6}');
    await settle();
    await user.tab();
    await settle();

    fireEvent.mouseEnter(viewport);
    await settle();
    expect(viewport).toHaveAttribute('data-expanded');
    fireEvent.mouseLeave(viewport);
    await settle();
    expect(viewport).toHaveAttribute('data-expanded');
  });

  it('keeps expanded during an active touch swipe even if mouseleave fires', async () => {
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await click(button);

    const root = screen.getByTestId('root');
    const viewport = screen.getByTestId('viewport');

    Object.defineProperty(root, 'setPointerCapture', {
      value: () => {},
      configurable: true,
    });
    Object.defineProperty(root, 'releasePointerCapture', {
      value: () => {},
      configurable: true,
    });

    fireEvent.pointerDown(root, {
      clientX: 100,
      clientY: 100,
      button: 0,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    fireEvent.pointerMove(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    expect(viewport).toHaveAttribute('data-expanded');

    fireEvent.mouseLeave(viewport);
    await settle();

    expect(viewport).toHaveAttribute('data-expanded');

    fireEvent.pointerUp(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    expect(viewport).not.toHaveAttribute('data-expanded');
  });

  it('keeps expanded when a touch swipe is canceled without leaving the viewport', async () => {
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await click(button);

    const root = screen.getByTestId('root');
    const viewport = screen.getByTestId('viewport');

    Object.defineProperty(root, 'setPointerCapture', {
      value: () => {},
      configurable: true,
    });

    fireEvent.pointerDown(root, {
      clientX: 100,
      clientY: 100,
      button: 0,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    fireEvent.pointerMove(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    expect(root).toHaveAttribute('data-swiping');
    expect(viewport).toHaveAttribute('data-expanded');

    fireEvent.pointerCancel(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    expect(root).not.toHaveAttribute('data-swiping');
    expect(viewport).toHaveAttribute('data-expanded');
  });

  it('collapses after a touch swipe is canceled if mouseleave already fired', async () => {
    render(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));
    await settle();

    const button = screen.getByRole('button', { name: 'add' });
    await click(button);

    const root = screen.getByTestId('root');
    const viewport = screen.getByTestId('viewport');

    Object.defineProperty(root, 'setPointerCapture', {
      value: () => {},
      configurable: true,
    });

    fireEvent.pointerDown(root, {
      clientX: 100,
      clientY: 100,
      button: 0,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    fireEvent.pointerMove(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    fireEvent.mouseLeave(viewport);
    fireEvent.pointerCancel(root, {
      clientX: 100,
      clientY: 120,
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
    });
    await settle();

    expect(root).not.toHaveAttribute('data-swiping');
    expect(viewport).not.toHaveAttribute('data-expanded');
  });

  describe('timers', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function dispatchWindowEvent(type: 'blur' | 'focus') {
      const event = new FocusEvent(type);
      // jsdom reports an empty `composedPath()` for events dispatched on the window.
      Object.defineProperty(event, 'composedPath', { value: () => [window] });
      window.dispatchEvent(event);
    }

    it('pauses timers when hovering', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      fireEvent.mouseEnter(screen.getByTestId('viewport'));
      await settle();

      await tick(5001);

      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('resumes timers when not hovering', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      const viewport = screen.getByTestId('viewport');
      fireEvent.mouseEnter(viewport);
      await settle();

      await tick(5000);

      fireEvent.mouseLeave(viewport);
      await settle();

      await tick(4999);

      expect(screen.queryByTestId('root')).not.toBe(null);

      await tick(2);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('pauses timers when the viewport is focused', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'F6' });
      await settle();

      await tick(5001);

      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('runs timers when onFocus redirects focus outside the viewport', async () => {
      const manager = Toast.createToastManager();
      let origin: HTMLButtonElement | undefined;
      render(() => (
        <Toast.Provider toastManager={manager}>
          <button
            ref={(element: HTMLButtonElement) => {
              origin = element;
            }}
            type="button"
          >
            origin
          </button>
          <Toast.Viewport data-testid="viewport" onFocus={() => origin?.focus()}>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();

      manager.add({ title: 'title' });
      origin?.focus();
      await settle();
      expect(origin).toHaveFocus();
      expect(screen.getByTestId('root')).toBeInTheDocument();

      fireEvent.keyDown(screen.getByRole('button', { name: 'origin' }), { key: 'F6' });
      await settle();

      expect(origin).toHaveFocus();
      expect(screen.getByTestId('viewport')).not.toHaveAttribute('data-expanded');
      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBeInTheDocument();
    });

    it('runs new toast timers after onFocus closes the last toast', async () => {
      const manager = Toast.createToastManager();
      render(() => (
        <Toast.Provider toastManager={manager}>
          <button type="button">origin</button>
          <Toast.Viewport data-testid="viewport" onFocus={() => manager.close()}>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();

      const origin = screen.getByRole('button', { name: 'origin' });
      manager.add({ title: 'first' });
      origin.focus();
      await settle();
      expect(origin).toHaveFocus();
      expect(screen.getByTestId('root')).toBeInTheDocument();

      fireEvent.keyDown(screen.getByRole('button', { name: 'origin' }), { key: 'F6' });
      await tick(100);
      expect(origin).toHaveFocus();
      expect(screen.queryByTestId('root')).not.toBeInTheDocument();

      manager.add({ title: 'second' });
      await settle();
      const viewport = screen.getByTestId('viewport');
      expect(viewport).not.toHaveAttribute('data-expanded');
      fireEvent.mouseEnter(viewport);
      await settle();
      expect(viewport).toHaveAttribute('data-expanded');
      await tick(5001);
      expect(screen.getByTestId('root')).toBeInTheDocument();

      fireEvent.mouseLeave(viewport);
      await settle();
      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBeInTheDocument();
    });

    it.each(['hovering', 'focused'] as const)(
      'keeps timers paused while still %s after the other interaction ends',
      async (remainingInteraction) => {
        render(() => (
          <Toast.Provider>
            <Toast.Viewport data-testid="viewport">
              <List />
            </Toast.Viewport>
            <Button />
          </Toast.Provider>
        ));
        await settle();

        const addButton = screen.getByRole('button', { name: 'add' });
        addButton.focus();
        await click(addButton);
        await tick(1000);

        fireEvent.keyDown(addButton, { key: 'F6' });
        await settle();

        const action = screen.getByRole('button', { name: 'action' });
        const viewport = screen.getByTestId('viewport');
        action.focus();
        await settle();
        expect(action).toHaveFocus();
        fireEvent.mouseEnter(viewport);
        await settle();

        if (remainingInteraction === 'hovering') {
          addButton.focus();
        } else {
          fireEvent.mouseLeave(viewport);
        }
        await settle();
        expect(remainingInteraction === 'hovering' ? addButton : action).toHaveFocus();

        await tick(5001);
        expect(screen.getByTestId('root')).toBeInTheDocument();

        if (remainingInteraction === 'hovering') {
          fireEvent.mouseLeave(viewport);
        } else {
          addButton.focus();
        }
        await settle();
        expect(addButton).toHaveFocus();

        await tick(3999);
        expect(screen.getByTestId('root')).toBeInTheDocument();

        await tick(2);
        expect(screen.queryByTestId('root')).not.toBeInTheDocument();
      },
    );

    it('restores focus and resumes timers on shift+Tab out of the focused viewport', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      button.focus();
      await click(button);
      fireEvent.keyDown(button, { key: 'F6' });
      await settle();

      const viewport = screen.getByTestId('viewport');
      expect(viewport).toHaveFocus();

      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBe(null);

      fireEvent.keyDown(viewport, { key: 'Tab', shiftKey: true });
      await settle();

      expect(button).toHaveFocus();

      await tick(5001);
      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('keeps the viewport focused when Tab is pressed without shift', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      button.focus();
      await click(button);
      fireEvent.keyDown(button, { key: 'F6' });
      await settle();

      const viewport = screen.getByTestId('viewport');
      fireEvent.keyDown(viewport, { key: 'Tab' });
      await settle();

      // Forward Tab moves into the toasts, so the viewport must not hand focus back.
      expect(button).not.toHaveFocus();

      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('collapses and resumes timers on a touch outside the viewport', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      const viewport = screen.getByTestId('viewport');
      fireEvent.mouseEnter(viewport);
      await settle();

      expect(viewport).toHaveAttribute('data-expanded');

      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBe(null);

      fireEvent.pointerDown(document.body, { pointerType: 'touch' });
      await settle();

      expect(viewport).not.toHaveAttribute('data-expanded');

      await tick(5001);
      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('stays expanded on a touch inside the viewport', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      const viewport = screen.getByTestId('viewport');
      fireEvent.mouseEnter(viewport);
      await settle();

      fireEvent.pointerDown(viewport, { pointerType: 'touch' });
      await settle();

      expect(viewport).toHaveAttribute('data-expanded');

      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('ignores a mouse pointerdown outside the viewport', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      fireEvent.mouseEnter(screen.getByTestId('viewport'));
      await settle();

      // Only touch activity ends the paused interaction; a mouse press outside
      // is followed by a `mouseleave`, which handles the collapse instead.
      fireEvent.pointerDown(document.body, { pointerType: 'mouse' });
      await settle();

      expect(screen.getByTestId('viewport')).toHaveAttribute('data-expanded');

      await tick(5001);
      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('keeps a toast added while the window is blurred paused until the window regains focus', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager}>
          <Toast.Portal>
            <Toast.Viewport>
              <List />
            </Toast.Viewport>
          </Toast.Portal>
        </Toast.Provider>
      ));
      await settle();

      dispatchWindowEvent('blur');
      await settle();
      manager.add({ title: 'title' });
      await settle();

      await tick(5001);
      expect(screen.getByTestId('root')).toBeInTheDocument();

      dispatchWindowEvent('focus');
      await settle();
      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('keeps timers paused when the window blurs again before its focus settles', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager}>
          <Toast.Portal>
            <Toast.Viewport>
              <List />
            </Toast.Viewport>
          </Toast.Portal>
        </Toast.Provider>
      ));
      await settle();

      manager.add({ title: 'title' });
      await settle();
      dispatchWindowEvent('blur');
      await settle();
      dispatchWindowEvent('focus');
      dispatchWindowEvent('blur');
      await settle();

      await tick(5001);
      expect(screen.getByTestId('root')).toBeInTheDocument();

      dispatchWindowEvent('focus');
      await settle();
      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('runs the timer of a toast added after the window regained focus while empty', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager}>
          <Toast.Portal>
            <Toast.Viewport>
              <List />
            </Toast.Viewport>
          </Toast.Portal>
        </Toast.Provider>
      ));
      await settle();

      manager.add({ id: 'manual', title: 'manual', timeout: 0 });
      await settle();
      dispatchWindowEvent('blur');
      await settle();
      manager.close('manual');
      await settle();
      await tick(100);
      expect(screen.queryByTestId('root')).toBe(null);

      dispatchWindowEvent('focus');
      await tick(1);
      manager.add({ title: 'title' });
      await settle();
      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('runs the timer of a toast added by a window focus listener after the window blurred while empty', async ({
      onTestFinished,
    }) => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager}>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();

      dispatchWindowEvent('blur');
      await settle();
      // Registered after the viewport's listener, so it runs before the deferred focus update.
      const addToast = () => manager.add({ title: 'title' });
      window.addEventListener('focus', addToast);
      onTestFinished(() => window.removeEventListener('focus', addToast));

      dispatchWindowEvent('focus');
      await settle();
      expect(screen.getByTestId('root')).toBeInTheDocument();

      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it('keeps timers paused on F6 after the outer focus guard returned focus to the page', async () => {
      const manager = Toast.createToastManager();
      render(() => (
        <Toast.Provider toastManager={manager}>
          <button type="button">origin</button>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();
      manager.add({ title: 'title' });
      await settle();
      const origin = screen.getByRole('button', { name: 'origin' });
      const viewport = screen.getByTestId('viewport');

      origin.focus();
      await settle();
      fireEvent.keyDown(origin, { key: 'F6' });
      await settle();
      expect(viewport).toHaveFocus();

      // Leaving without the keyboard keeps the guards rendered, so tabbing forward from
      // the page reaches the outer guard, which returns focus to the F6 origin.
      origin.focus();
      await settle();
      const outerGuard = viewport.previousElementSibling as HTMLElement;
      outerGuard.focus();
      await settle();
      expect(origin).toHaveFocus();

      fireEvent.keyDown(origin, { key: 'F6' });
      await settle();
      expect(viewport).toHaveFocus();
      expect(viewport).toHaveAttribute('data-expanded');

      await tick(5001);

      expect(screen.queryByTestId('root')).not.toBe(null);
    });

    it('resumes timers after tabbing past the last toast when the F6 origin was disabled', async () => {
      const manager = Toast.createToastManager();
      render(() => (
        <Toast.Provider toastManager={manager}>
          <button type="button">origin</button>
          <button type="button">other</button>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();
      manager.add({ title: 'title' });
      await settle();
      const origin = screen.getByRole<HTMLButtonElement>('button', { name: 'origin' });
      const viewport = screen.getByTestId('viewport');

      origin.focus();
      await settle();
      fireEvent.keyDown(origin, { key: 'F6' });
      await settle();
      expect(viewport).toHaveAttribute('data-expanded');

      screen.getByTestId('root').focus();
      await settle();
      origin.disabled = true;
      // Tabbing past the last toast lands on the trailing guard, which can't restore focus.
      const trailingGuard = viewport.lastElementChild as HTMLElement;
      trailingGuard.focus();
      await settle();

      screen.getByRole('button', { name: 'other' }).focus();
      await settle();
      expect(viewport).not.toHaveAttribute('data-expanded');

      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it.skipIf(!isJSDOM)('resumes timers when the viewport is blurred', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'F6' });
      await settle();

      await tick(5001);

      button.focus();
      await settle();

      await tick(5001);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it.skipIf(!isJSDOM)('resumes timers when the window regains focus', async () => {
      const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });

      await click(button);

      expect(screen.queryByTestId('root')).not.toBe(null);
      const blurListener = addEventListenerSpy.mock.calls.find(
        (call) => call[0] === 'blur' && call[2] === true,
      )?.[1] as EventListener | undefined;
      const focusListener = addEventListenerSpy.mock.calls.find(
        (call) => call[0] === 'focus' && call[2] === true,
      )?.[1] as EventListener | undefined;

      addEventListenerSpy.mockRestore();

      expect(blurListener).toBeDefined();
      expect(focusListener).toBeDefined();

      if (!blurListener || !focusListener) {
        throw new Error('Expected window focus and blur listeners to be registered.');
      }

      const blurEvent = new FocusEvent('blur');
      Object.defineProperty(blurEvent, 'composedPath', {
        value: () => [window],
      });

      const focusEvent = new FocusEvent('focus');
      Object.defineProperty(focusEvent, 'composedPath', {
        value: () => [window],
      });

      await tick(1000);

      blurListener(blurEvent);
      await settle();

      await tick(5000);

      expect(screen.queryByTestId('root')).not.toBe(null);

      focusListener(focusEvent);
      await settle();

      await tick(3999);

      expect(screen.queryByTestId('root')).not.toBe(null);

      await tick(2);

      expect(screen.queryByTestId('root')).toBe(null);
    });

    it.skipIf(!isJSDOM)(
      'keeps timers paused on mouseleave while the window is blurred',
      async () => {
        const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

        render(() => (
          <Toast.Provider>
            <Toast.Viewport data-testid="viewport">
              <List />
            </Toast.Viewport>
            <Button />
          </Toast.Provider>
        ));
        await settle();

        const button = screen.getByRole('button', { name: 'add' });
        await click(button);

        const viewport = screen.getByTestId('viewport');

        const blurListener = addEventListenerSpy.mock.calls.find(
          (call) => call[0] === 'blur' && call[2] === true,
        )?.[1] as EventListener | undefined;
        addEventListenerSpy.mockRestore();

        if (!blurListener) {
          throw new Error('Expected window blur listener to be registered.');
        }

        const blurEvent = new FocusEvent('blur');
        Object.defineProperty(blurEvent, 'composedPath', { value: () => [window] });

        // Hovering pauses the timer.
        fireEvent.mouseEnter(viewport);
        await settle();
        await tick(1000);

        // The window loses focus while still hovering.
        blurListener(blurEvent);
        await settle();

        // Leaving with the pointer must not resume the timer while the window is
        // blurred, otherwise the toast could expire off-screen.
        fireEvent.mouseLeave(viewport);
        await settle();
        await tick(10000);

        expect(screen.queryByTestId('root')).not.toBe(null);
      },
    );

    it.skipIf(!isJSDOM)(
      'collapses a deferred mouseleave after a closing toast is removed while blurred',
      async () => {
        const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
        const animationsDisabled = (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED;
        (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

        try {
          function CloseNewestButton() {
            const manager = Toast.useToastManager();

            return (
              <button
                onClick={() => {
                  manager.close(manager.toasts[0]?.id);
                }}
              >
                close newest
              </button>
            );
          }

          render(() => (
            <Toast.Provider>
              <Toast.Viewport data-testid="viewport">
                <List />
              </Toast.Viewport>
              <Button />
              <CloseNewestButton />
            </Toast.Provider>
          ));
          await settle();

          const button = screen.getByRole('button', { name: 'add' });
          await click(button);
          await click(button);

          const viewport = screen.getByTestId('viewport');
          const newestRoot = screen.getAllByTestId('root')[0];
          let finishAnimation!: () => void;
          const animationFinished = new Promise<void>((resolve) => {
            finishAnimation = resolve;
          });

          Object.defineProperty(newestRoot, 'getAnimations', {
            value: () => [{ finished: animationFinished }],
            configurable: true,
          });

          fireEvent.mouseEnter(viewport);
          await settle();
          expect(viewport).toHaveAttribute('data-expanded');

          await click(screen.getByRole('button', { name: 'close newest' }));
          expect(newestRoot).toHaveAttribute('data-ending-style');

          const blurListener = addEventListenerSpy.mock.calls.find(
            (call) => call[0] === 'blur' && call[2] === true,
          )?.[1] as EventListener | undefined;

          if (!blurListener) {
            throw new Error('Expected window blur listener to be registered.');
          }

          const blurEvent = new FocusEvent('blur');
          Object.defineProperty(blurEvent, 'composedPath', { value: () => [window] });

          fireEvent.mouseLeave(viewport);
          await settle();

          blurListener(blurEvent);
          await settle();

          await tick(20);
          finishAnimation();
          await settle();
          await settle();

          expect(screen.queryAllByTestId('root')).toHaveLength(1);
          expect(viewport).not.toHaveAttribute('data-expanded');
        } finally {
          addEventListenerSpy.mockRestore();
          (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = animationsDisabled;
        }
      },
    );

    it.skipIf(!isJSDOM)(
      'keeps timers paused on viewport blur while the window is blurred',
      async () => {
        const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

        render(() => (
          <Toast.Provider>
            <Toast.Viewport data-testid="viewport">
              <List />
            </Toast.Viewport>
            <Button />
          </Toast.Provider>
        ));
        await settle();

        const button = screen.getByRole('button', { name: 'add' });
        await click(button);

        const blurListener = addEventListenerSpy.mock.calls.find(
          (call) => call[0] === 'blur' && call[2] === true,
        )?.[1] as EventListener | undefined;
        addEventListenerSpy.mockRestore();

        if (!blurListener) {
          throw new Error('Expected window blur listener to be registered.');
        }

        fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'F6' });
        await settle();
        expect(screen.getByTestId('viewport')).toHaveFocus();

        await tick(1000);

        const blurEvent = new FocusEvent('blur');
        Object.defineProperty(blurEvent, 'composedPath', { value: () => [window] });

        blurListener(blurEvent);
        await settle();

        button.focus();
        await settle();

        await tick(10000);

        expect(screen.queryByTestId('root')).not.toBe(null);
      },
    );
  });

  describe('focus management', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.skipIf(!isJSDOM)('skips toasts animating out when tabbing into the viewport', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });
      await click(button); // oldest toast
      await click(button); // newest toast (toasts[0])

      const roots = screen.getAllByTestId('root');
      const newest = roots[0];
      const survivor = roots[1];

      // Close the newest toast. It enters the `ending` state and stays mounted
      // because the exit animation hasn't completed (no clock tick). The close
      // button is `aria-hidden` until expanded, so query it by attribute.
      (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;
      const newestCloseButton = document.querySelectorAll(
        '[aria-label="close-press"]',
      )[0] as HTMLElement;
      fireEvent.click(newestCloseButton);
      flush();

      // F6 focuses the viewport and renders the focus guards.
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'F6' });
      flush();

      const viewport = screen.getByTestId('viewport');
      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement;
      fireEvent.focus(guard, { relatedTarget: viewport });
      flush();

      expect(survivor).toHaveFocus();
      expect(newest).not.toHaveFocus();
    });

    it.skipIf(!isJSDOM)('returns focus when no toast can receive focus', async () => {
      render(() => (
        <Toast.Provider limit={0}>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });
      button.focus();
      await click(button);

      fireEvent.keyDown(button, { key: 'F6' });
      await settle();

      const viewport = screen.getByTestId('viewport');
      expect(viewport).toHaveFocus();

      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement;
      fireEvent.focus(guard, { relatedTarget: viewport });
      await settle();

      expect(button).toHaveFocus();
    });

    it.skipIf(!isJSDOM)('returns focus to the trigger when every toast is closed', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });
      button.focus();
      await click(button);

      fireEvent.keyDown(button, { key: 'F6' });
      await settle();
      const viewport = screen.getByTestId('viewport');
      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement;
      fireEvent.focus(guard, { relatedTarget: viewport });
      await settle();

      expect(screen.getByTestId('root')).toHaveFocus();

      // Closing everything leaves no toast to hand focus to.
      manager.close();
      await settle();

      expect(button).toHaveFocus();
    });

    it.skipIf(!isJSDOM)('moves focus past toasts animating out when one is closed', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });
      button.focus();

      manager.add({ title: 'oldest' });
      await settle();
      manager.add({ id: 'middle', title: 'middle' });
      await settle();
      manager.add({ id: 'newest', title: 'newest' });
      await settle();

      const [newest, middle, oldest] = screen.getAllByTestId('root');
      expect(middle).toHaveTextContent('middle');

      fireEvent.keyDown(button, { key: 'F6' });
      await settle();
      const viewport = screen.getByTestId('viewport');
      const guard = document.querySelector('[data-base-ui-focus-guard]') as HTMLElement;
      fireEvent.focus(guard, { relatedTarget: viewport });
      await settle();

      expect(newest).toHaveFocus();

      // Dismissing both in one go leaves the middle toast animating out while
      // the focused toast closes, so focus has to skip over it.
      (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;
      manager.close('middle');
      manager.close('newest');
      flush();

      expect(middle).toHaveAttribute('data-ending-style');
      expect(oldest).toHaveFocus();
    });

    it.skipIf(!isJSDOM)('leaves focus alone when it is outside the viewport', async () => {
      const manager = Toast.createToastManager();

      render(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      const button = screen.getByRole('button', { name: 'add' });
      button.focus();
      await click(button);
      await click(button);

      // Focus never entered the viewport, so closing a toast must not steal it.
      manager.close();
      await settle();

      expect(button).toHaveFocus();
    });
  });

  describeConformance(
    (props) => <Toast.Viewport {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Toast.Provider>{node()}</Toast.Provider>);
      },
    }),
  );

  it.skipIf(isJSDOM)('sets the measured frontmost toast height CSS variable', async () => {
    const { user } = await renderUpstream(() => (
      <Toast.Provider>
        <Toast.Viewport data-testid="viewport">
          <List />
        </Toast.Viewport>
        <Button />
      </Toast.Provider>
    ));

    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() =>
      expect(
        screen.getByTestId('viewport').style.getPropertyValue('--toast-frontmost-height'),
      ).not.toBe(''),
    );
  });

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('real browser input', () => {
      it.each([
        {
          name: 'hidden',
          disable: (element: HTMLButtonElement) => {
            element.hidden = true;
          },
        },
        {
          name: 'disabled',
          disable: (element: HTMLButtonElement) => {
            element.disabled = true;
          },
        },
        {
          name: 'inert',
          disable: (element: HTMLButtonElement) => {
            element.inert = true;
          },
        },
      ])('leaves F6 to the browser when its origin becomes $name', async ({ disable }) => {
        const manager = Toast.createToastManager();
        const { user } = await renderUpstream(() => (
          <Toast.Provider toastManager={manager}>
            <button type="button">origin</button>
            <Toast.Viewport data-testid="viewport">
              <List />
            </Toast.Viewport>
          </Toast.Provider>
        ));
        const origin = screen.getByRole<HTMLButtonElement>('button', { name: 'origin' });
        await act(async () => {
          manager.add({ title: 'title' });
          origin.focus();
        });
        await user.keyboard('{F6}');
        const viewport = screen.getByTestId('viewport');
        expect(viewport).toHaveFocus();
        disable(origin);

        expect(fireEvent.keyDown(viewport, { key: 'F6' })).toBe(true);
      });
    });
  });

  describe.skipIf(isJSDOM)('real browser input', () => {
    function TitleList() {
      const manager = Toast.useToastManager();
      return (
        <For each={manager.toasts} keyed={(toast) => toast.id}>
          {(item) => (
            <Toast.Root toast={item()} data-testid={item().id}>
              <Toast.Title data-testid={`${item().id}-title`} />
            </Toast.Root>
          )}
        </For>
      );
    }

    it('returns focus to the origin when onClose adds an unmounted replacement toast', async () => {
      const { userEvent } = await import('vitest/browser');
      const manager = Toast.createToastManager();
      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <button type="button">origin</button>
          <Toast.Viewport data-testid="viewport">
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));
      const origin = screen.getByRole('button', { name: 'origin' });
      await act(async () => {
        manager.add({
          id: 'first',
          title: 'first',
          onClose: () => manager.add({ id: 'replacement', title: 'replacement' }),
        });
        origin.focus();
      });
      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{F6}{Tab}');
      });
      expect(screen.getByTestId('first')).toHaveFocus();
      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{Escape}');
      });
      expect(await screen.findByTestId('replacement')).toBeInTheDocument();
      expect(screen.queryByTestId('first')).not.toBeInTheDocument();
      expect(origin).toHaveFocus();
    });

    it('keeps timers paused when a hovered toast is clicked while nothing had focus', async ({
      onTestFinished,
    }) => {
      const { userEvent } = await import('vitest/browser');
      onTestFinished(resetBrowserPointer);
      const manager = Toast.createToastManager();

      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} timeout={300}>
          <Toast.Viewport>
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));

      await act(async () => {
        manager.add({ id: 'toast', title: 'title' });
      });
      expect(document.activeElement).toBe(document.body);

      // Real browser input (vitest/browser) updates React state outside Testing Library's act.
      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.click(screen.getByTestId('toast-title'));
      });
      expect(screen.getByTestId('toast')).toHaveFocus();

      await act(async () => {
        await wait(600);
      });

      expect(screen.getByTestId('toast')).toBeInTheDocument();
    });

    it('keeps timers paused when the window regains focus while a toast is hovered', async ({
      onTestFinished,
    }) => {
      const { userEvent } = await import('vitest/browser');
      onTestFinished(resetBrowserPointer);
      const manager = Toast.createToastManager();

      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} timeout={300}>
          <Toast.Viewport data-testid="viewport">
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));

      await act(async () => {
        manager.add({ id: 'toast', title: 'title' });
      });

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.hover(screen.getByTestId('toast'));
      });
      expect(screen.getByTestId('viewport')).toHaveAttribute('data-expanded');

      // Focusing an element in the parent frame blurs this window for real.
      const parentInput = window.parent.document.createElement('input');
      // Keep the parent layout unchanged so the pointer stays over the toast.
      parentInput.style.position = 'fixed';
      parentInput.style.left = '-1000px';
      window.parent.document.body.appendChild(parentInput);
      onTestFinished(() => parentInput.remove());

      await act(async () => {
        parentInput.focus();
        await wait(50);
      });
      expect(document.hasFocus()).toBe(false);

      await act(async () => {
        window.focus();
        await wait(50);
      });
      expect(document.hasFocus()).toBe(true);

      await act(async () => {
        await wait(600);
      });

      expect(screen.getByTestId('toast')).toBeInTheDocument();
    });

    it('moves focus to a visible toast when the next one was limited', async () => {
      const { userEvent } = await import('vitest/browser');
      const manager = Toast.createToastManager();

      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} limit={2} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));

      await act(async () => {
        manager.add({ id: 'oldest', title: 'oldest' });
        manager.add({ id: 'middle', title: 'middle' });
        manager.add({ id: 'newest', title: 'newest' });
      });

      const middle = screen.getByTestId('middle');
      expect(screen.getByTestId('oldest')).toHaveAttribute('inert');

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{F6}');
      });
      expect(screen.getByTestId('viewport')).toHaveFocus();

      await act(async () => middle.focus());
      expect(middle).toHaveFocus();
      expect(middle.matches(':focus-visible')).toBe(true);

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{Escape}');
      });
      await waitFor(() => {
        expect(middle).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('newest')).toHaveFocus();
    });

    it('moves focus to a toast that stays open when onClose closes another', async () => {
      const { userEvent } = await import('vitest/browser');
      const manager = Toast.createToastManager();

      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));

      await act(async () => {
        manager.add({ id: 'oldest', title: 'oldest' });
        manager.add({
          id: 'middle',
          title: 'middle',
          onClose: () => manager.close('oldest'),
        });
        manager.add({ id: 'newest', title: 'newest' });
      });

      const middle = screen.getByTestId('middle');
      const oldest = screen.getByTestId('oldest');

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{F6}');
      });
      await act(async () => middle.focus());
      expect(middle.matches(':focus-visible')).toBe(true);

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{Escape}');
      });
      await waitFor(() => {
        expect(middle).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(oldest).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('newest')).toHaveFocus();
    });

    it('moves focus to the next toast when the closed toast adds one in onClose', async () => {
      const { userEvent } = await import('vitest/browser');
      const manager = Toast.createToastManager();

      await renderUpstream(() => (
        <Toast.Provider toastManager={manager} timeout={0}>
          <Toast.Viewport data-testid="viewport">
            <TitleList />
          </Toast.Viewport>
        </Toast.Provider>
      ));

      await act(async () => {
        manager.add({ id: 'oldest', title: 'oldest' });
        manager.add({
          id: 'middle',
          title: 'middle',
          onClose: () => manager.add({ id: 'added', title: 'added' }),
        });
        manager.add({ id: 'newest', title: 'newest' });
      });

      const middle = screen.getByTestId('middle');

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{F6}');
      });
      await act(async () => middle.focus());
      expect(middle.matches(':focus-visible')).toBe(true);

      // eslint-disable-next-line testing-library/no-unnecessary-act
      await act(async () => {
        await userEvent.keyboard('{Escape}');
      });
      await waitFor(() => {
        expect(middle).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('added')).toBeInTheDocument();
      expect(screen.getByTestId('oldest')).toHaveFocus();
    });
  });
});
