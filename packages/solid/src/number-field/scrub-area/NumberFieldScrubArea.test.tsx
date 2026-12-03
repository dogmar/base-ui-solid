import {
  renderWithProps,
  act,
  isJSDOM,
  wait,
  createClipboardData,
  createRenderer,
  describeConformance,
} from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, fireEvent } from '@solidjs/testing-library';
import { platform } from '../../base-utils/platform';
import { NumberField } from '../index';

const isWebKit = platform.engine.webkit;

function createPointerDownEvent(elm: HTMLElement) {
  const box = elm.getBoundingClientRect();
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  return new PointerEvent('pointerdown', {
    bubbles: true,
    clientX: centerX,
    clientY: centerY,
  });
}

describe('<NumberField.ScrubArea />', () => {
  const { render: renderUpstream } = createRenderer();
  it('has presentation role', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.ScrubArea />
      </NumberField.Root>
    ));
    expect(screen.queryByRole('presentation')).not.toBe(null);
  });

  describe('touch input', () => {
    function createTouch(target: EventTarget) {
      if (typeof Touch === 'function') {
        return new Touch({ identifier: 1, target, clientX: 0, clientY: 0 });
      }
      return { clientX: 0, clientY: 0 };
    }

    async function renderScrubArea() {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ));
      // The touch-prevent listener is attached in a post-render effect.
      flush();
      await Promise.resolve();
      flush();
      return { scrubArea: screen.getByTestId('scrub-area') };
    }

    it('blocks scrolling for a single-touch scrub', async () => {
      const { scrubArea } = await renderScrubArea();
      const notCanceled = fireEvent.touchStart(scrubArea, {
        touches: [createTouch(scrubArea)],
      });
      expect(notCanceled).toBe(false);
    });

    it('leaves multi-touch gestures such as pinch-zoom to the browser', async () => {
      const { scrubArea } = await renderScrubArea();
      const notCanceled = fireEvent.touchStart(scrubArea, {
        touches: [createTouch(scrubArea), createTouch(scrubArea)],
      });
      expect(notCanceled).toBe(true);
    });
  });

  describe('pointerdown guards', () => {
    function renderScrubArea(props?: NumberField.Root.Props) {
      render(() => (
        <NumberField.Root defaultValue={0} data-testid="root" {...props}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ));
      return {
        scrubArea: screen.getByTestId('scrub-area'),
        root: screen.getByTestId('root'),
      };
    }

    it('ignores non-primary pointer buttons', async () => {
      const { scrubArea, root } = renderScrubArea();

      scrubArea.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 1 }));
      flush();
      await Promise.resolve();
      flush();

      expect(root).not.toHaveAttribute('data-scrubbing');
    });

    it('does not start scrubbing when the field is read-only', async () => {
      const { scrubArea, root } = renderScrubArea({ readOnly: true });

      scrubArea.dispatchEvent(createPointerDownEvent(scrubArea));
      flush();
      await Promise.resolve();
      flush();

      expect(root).not.toHaveAttribute('data-scrubbing');
    });
  });
  it('keeps a selection the consumer sets in onFocus when a mouse press focuses the input', async () => {
    render(() => (
      <NumberField.Root defaultValue={100}>
        <NumberField.Input
          onFocus={(event) => (event.currentTarget as HTMLInputElement).select()}
        />
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>
    ));

    const input = screen.getByRole<HTMLInputElement>('textbox');

    screen
      .getByTestId('scrub-area')
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
    flush();
    await Promise.resolve();
    flush();

    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);
  });

  describe('click without scrubbing', () => {
    async function pressAndRelease(scrubArea: HTMLElement, nativeClick: boolean) {
      scrubArea.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
      );
      flush();
      await Promise.resolve();
      flush();

      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
      if (nativeClick) {
        // The native click arrives after pointerup in the same task.
        fireEvent.click(scrubArea);
      }
      // The synthesized click is deferred by one task (20ms in Firefox).
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
      flush();
    }

    it.each([
      { name: 'the native click arrives', nativeClick: true },
      { name: 'no native click arrives', nativeClick: false },
    ])('fires onClick once when $name', async ({ nativeClick }) => {
      const handleClick = vi.fn();

      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.ScrubArea data-testid="scrub-area" onClick={handleClick}>
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
          <NumberField.Input />
        </NumberField.Root>
      ));

      await pressAndRelease(screen.getByTestId('scrub-area'), nativeClick);

      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describeConformance(
    (props) => <NumberField.ScrubArea {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render: async (node) => {
        return render(() => <NumberField.Root>{node()}</NumberField.Root>);
      },
    }),
  );

  it('should fire onClick on child elements', async () => {
    const handleScrubAreaClick = vi.fn();
    const handleLabelClick = vi.fn();

    const { user } = await renderUpstream(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.ScrubArea onClick={handleScrubAreaClick}>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
          <label onClick={handleLabelClick}>Amount</label>
          <NumberField.ScrubAreaCursor />
        </NumberField.ScrubArea>
      </NumberField.Root>
    ));

    await user.click(screen.getByText('Amount'));

    expect(handleLabelClick.mock.calls.length).toBe(1);
    expect(handleScrubAreaClick.mock.calls.length).toBe(1);
  });

  // Only run the following tests in Chromium/Firefox.

  it.skipIf(isJSDOM || isWebKit)(
    'should increment or decrement the value when scrubbing with the pointer',
    async () => {
      await renderUpstream(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ));

      const scrubArea = screen.getByTestId('scrub-area');
      const input = screen.getByRole('textbox');

      await act(async () => {
        scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -10 }));
      });

      expect(input).toHaveValue('-10');
      await act(async () => {
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 5 }));
      });

      expect(input).toHaveValue('-5');

      await act(async () => {
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -2 }));
      });

      expect(input).toHaveValue('-7');
    },
  );

  it.skipIf(isJSDOM || isWebKit)(
    'tracks visual viewport scale and removes scrub listeners after pointer lock exits',
    async () => {
      const visualViewport = window.visualViewport;
      if (!visualViewport) {
        throw new Error('Expected visualViewport in a browser test.');
      }

      let scale = 2;
      const scaleGetter = vi.spyOn(visualViewport, 'scale', 'get').mockImplementation(() => scale);
      const addEventListener = vi.spyOn(window, 'addEventListener');
      const removeEventListener = vi.spyOn(window, 'removeEventListener');
      const pointerLock = vi
        .spyOn(document.body, 'requestPointerLock')
        .mockImplementation(() => Promise.resolve());

      try {
        await renderUpstream(() => (
          <NumberField.Root defaultValue={0} data-testid="root">
            <NumberField.Input />
            <NumberField.ScrubArea data-testid="scrub-area">
              <NumberField.ScrubAreaCursor data-testid="cursor" />
            </NumberField.ScrubArea>
          </NumberField.Root>
        ));

        const scrubArea = screen.getByTestId('scrub-area');
        const root = screen.getByTestId('root');

        await act(async () => {
          scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        });

        const cursor = screen.getByTestId('cursor');
        expect(cursor.style.transform).toContain('scale(0.5)');

        scale = 4;
        await act(async () => {
          window.dispatchEvent(createPointerMoveEvent({ movementX: 4 }));
        });
        expect(cursor.style.transform).toContain('scale(0.25)');

        const pointerUpListener = addEventListener.mock.calls.find(
          ([type]) => type === 'pointerup',
        );
        const pointerMoveListener = addEventListener.mock.calls.find(
          ([type]) => type === 'pointermove',
        );
        expect(pointerUpListener).toBeDefined();
        expect(pointerMoveListener).toBeDefined();

        await act(async () => {
          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        });

        expect(root).not.toHaveAttribute('data-scrubbing');
        expect(screen.queryByTestId('cursor')).toBe(null);
        expect(removeEventListener).toHaveBeenCalledWith('pointerup', pointerUpListener?.[1], true);
        expect(removeEventListener).toHaveBeenCalledWith(
          'pointermove',
          pointerMoveListener?.[1],
          true,
        );
      } finally {
        scaleGetter.mockRestore();
        addEventListener.mockRestore();
        removeEventListener.mockRestore();
        pointerLock.mockRestore();
      }
    },
  );

  it.skipIf(isJSDOM || isWebKit)(
    'clears the root scrubbing state when the scrub area unmounts mid-scrub',
    async () => {
      function App(props: { scrubAreaMounted: boolean }) {
        return (
          <NumberField.Root defaultValue={0} data-testid="root">
            <NumberField.Input />
            {props.scrubAreaMounted && (
              <NumberField.ScrubArea data-testid="scrub-area">
                <NumberField.ScrubAreaCursor />
              </NumberField.ScrubArea>
            )}
          </NumberField.Root>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, App, { scrubAreaMounted: true });

      const scrubArea = screen.getByTestId('scrub-area');
      const root = screen.getByTestId('root');

      await act(async () => {
        scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -10 }));
      });

      expect(root).toHaveAttribute('data-scrubbing');

      // Unmount the scrub area before pointerup; the root must not stay stuck in the scrubbing state.
      await act(async () => {
        setProps({ scrubAreaMounted: false });
      });

      expect(root).not.toHaveAttribute('data-scrubbing');
    },
  );

  it.skipIf(isJSDOM || isWebKit)(
    'syncs the visible input value when scrubbing after pasting',
    async () => {
      const onValueChange = vi.fn();

      await renderUpstream(() => (
        <NumberField.Root defaultValue={10} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ));

      const scrubArea = screen.getByTestId('scrub-area');
      const input = screen.getByRole('textbox') as HTMLInputElement;

      // Select the existing value so the paste replaces it rather than inserting at the caret.
      await act(async () => input.focus());
      input.select();
      fireEvent.paste(input, { clipboardData: createClipboardData('20') });

      expect(input).toHaveValue('20');
      expect(onValueChange.mock.lastCall?.[0]).toBe(20);

      await act(async () => {
        scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 2 }));
      });

      expect(onValueChange.mock.lastCall?.[0]).toBe(22);
      expect(input).toHaveValue('22');
    },
  );

  it.skipIf(isJSDOM || isWebKit)(
    'calls onValueChange while scrubbing and onValueCommitted on pointerup',
    async () => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();

      await renderUpstream(() => (
        <NumberField.Root
          defaultValue={0}
          onValueChange={onValueChange}
          onValueCommitted={onValueCommitted}
        >
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ));

      const scrubArea = screen.getByTestId('scrub-area');

      await act(async () => {
        scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 3 }));
      });

      // One or more changes depending on pixel sensitivity and environment
      expect(onValueChange.mock.calls.length).toBeGreaterThan(0);

      await act(async () => {
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      });

      expect(onValueCommitted.mock.calls.length).toBe(1);

      const lastChange = onValueChange.mock.lastCall?.[0];
      const committed = onValueCommitted.mock.calls[0][0];
      expect(committed).toBe(lastChange);
    },
  );

  // Gecko defers the pointer lock release by 20ms, so the scrub is still live right after
  // `pointerup` there; that path is covered by `NumberFieldScrubArea.gecko.test.tsx`.
  it.skipIf(isJSDOM || isWebKit || platform.engine.gecko)(
    'ignores pointer movement once the scrub has ended',
    async () => {
      await renderUpstream(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ));

      const scrubArea = screen.getByTestId('scrub-area');
      const input = screen.getByRole('textbox');

      await act(async () => {
        scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
        scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 10 }));
      });

      expect(input).toHaveValue('10');

      await act(async () => {
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        window.dispatchEvent(createPointerMoveEvent({ movementX: 10 }));
      });

      expect(input).toHaveValue('10');
    },
  );

  // React.Activity hides a mounted tree and replays its effects on reveal.
  describe('React.Activity', () => {
    it.todo('does not resume scrubbing when a hidden scrub area is revealed again');
  });

  describe('prop: pixelSensitivity', () => {
    it.skipIf(isJSDOM || isWebKit)(
      'does not change the value for a zero-distance move when sensitivity is 0',
      async () => {
        const onValueChange = vi.fn();

        await renderUpstream(
          // `snapOnStep` makes a zero-amount step observable: it would snap 3.5 down to 3.
          () => (
            <NumberField.Root defaultValue={3.5} step={1} snapOnStep onValueChange={onValueChange}>
              <NumberField.Input />
              <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={0}>
                <NumberField.ScrubAreaCursor />
              </NumberField.ScrubArea>
            </NumberField.Root>
          ),
        );

        const scrubArea = screen.getByTestId('scrub-area');

        await act(async () => {
          scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 0 }));
        });

        expect(screen.getByRole('textbox')).toHaveValue(new Intl.NumberFormat().format(3.5));
        expect(onValueChange).not.toHaveBeenCalled();
      },
    );

    it.skipIf(isJSDOM || isWebKit)(
      'should only increment if the pointer movement was greater than or equal to the value',
      async () => {
        await renderUpstream(() => (
          <NumberField.Root defaultValue={0}>
            <NumberField.Input />
            <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={5}>
              <NumberField.ScrubAreaCursor />
            </NumberField.ScrubArea>
          </NumberField.Root>
        ));

        const scrubArea = screen.getByTestId('scrub-area');
        const input = screen.getByRole('textbox');

        await act(async () => {
          scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -2 }));
        });

        expect(input).toHaveValue('0');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 2 }));
        });

        expect(input).toHaveValue('0');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 1 }));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 1 }));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 1 }));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 1 }));
        });

        expect(input).toHaveValue('0');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 1 }));
        });

        expect(input).toHaveValue('1');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 5 }));
        });

        expect(input).toHaveValue('6');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -4 }));
        });

        expect(input).toHaveValue('6');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -1 }));
        });

        expect(input).toHaveValue('5');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 5 }));
        });

        expect(input).toHaveValue('10');
      },
    );
  });

  describe('prop: teleportDistance', () => {
    it.skipIf(isJSDOM || isWebKit)(
      'wraps the virtual cursor around the allowed bounds',
      async () => {
        // Headless Chromium denies pointer lock, which unmounts the virtual cursor mid-test.
        const pointerLock = vi
          .spyOn(document.body, 'requestPointerLock')
          .mockImplementation(() => Promise.resolve());

        try {
          await renderUpstream(() => (
            <NumberField.Root defaultValue={0}>
              <NumberField.Input />
              {/* Pin the scrub area so the bounds don't shift as the value (and input width) grows. */}
              <NumberField.ScrubArea
                data-testid="scrub-area"
                teleportDistance={100}
                style={{
                  position: 'fixed',
                  left: `${100}px`,
                  top: `${100}px`,
                  width: `${20}px`,
                  height: `${20}px`,
                }}
              >
                <NumberField.ScrubAreaCursor data-testid="cursor" />
              </NumberField.ScrubArea>
            </NumberField.Root>
          ));

          const scrubArea = screen.getByTestId('scrub-area');

          await act(async () => {
            scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
          });

          const cursor = screen.getByTestId('cursor');
          // The bare cursor has no size, so its wrap coordinates are the bounds themselves.
          expect(cursor.offsetWidth).toBe(0);

          // Past the right bound (120 + 100 / 2): the cursor reappears at the left one.
          await act(async () => {
            scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 5000 }));
          });
          expect(cursor.style.transform).toContain('translate3d(50px,');

          // And symmetrically past the left bound (100 - 100 / 2).
          await act(async () => {
            scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: -5000 }));
          });
          expect(cursor.style.transform).toContain('translate3d(170px,');
        } finally {
          pointerLock.mockRestore();
        }
      },
    );
  });

  describe('prop: direction', () => {
    it.skipIf(isJSDOM || isWebKit)(
      'scrubs on vertical movement when direction is vertical',
      async () => {
        await renderUpstream(() => (
          <NumberField.Root defaultValue={0}>
            <NumberField.Input />
            <NumberField.ScrubArea data-testid="scrub-area" direction="vertical">
              <NumberField.ScrubAreaCursor />
            </NumberField.ScrubArea>
          </NumberField.Root>
        ));

        const scrubArea = screen.getByTestId('scrub-area');
        const input = screen.getByRole('textbox');

        await act(async () => {
          scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 10 }));
        });

        expect(input).toHaveValue('0');

        // Upward movement (negative Y) increases the value.
        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementY: -10 }));
        });

        expect(input).toHaveValue('10');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementY: 4 }));
        });

        expect(input).toHaveValue('6');
      },
    );

    it.skipIf(isJSDOM || isWebKit)(
      'should only scrub if the pointer moved in the given direction',
      async () => {
        await renderUpstream(() => (
          <NumberField.Root defaultValue={0}>
            <NumberField.Input />
            <NumberField.ScrubArea data-testid="scrub-area" direction="horizontal">
              <NumberField.ScrubAreaCursor />
            </NumberField.ScrubArea>
          </NumberField.Root>
        ));

        const scrubArea = screen.getByTestId('scrub-area');
        const input = screen.getByRole('textbox');

        await act(async () => {
          scrubArea.dispatchEvent(startPointerAtCenter(scrubArea));
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementX: 10 }));
        });

        expect(input).toHaveValue('10');

        await act(async () => {
          scrubArea.dispatchEvent(createPointerMoveEvent({ movementY: 10 }));
        });

        expect(input).toHaveValue('10');
      },
    );
  });

  it.skipIf(isJSDOM || isWebKit)(
    'should fire onClick once when clicked without scrubbing',
    async () => {
      const handleClick = vi.fn();

      await renderUpstream(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.ScrubArea
            data-testid="scrub-area"
            onClick={handleClick}
            style={{ display: 'inline-block', width: `${100}px`, height: `${40}px` }}
          >
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
          <NumberField.Input />
        </NumberField.Root>
      ));

      // Real browser input, so the native click and the synthesized one can both happen.

      const { userEvent } = await import('vitest/browser');
      await userEvent.click(screen.getByTestId('scrub-area'));
      // The synthesized click is deferred by one task (20ms in Firefox).
      await wait(50);

      expect(handleClick).toHaveBeenCalledTimes(1);
    },
  );
});

// TODO (@Janpot): Contribute https://github.com/testing-library/user-event/issues/903 and
// rely on `user.pointer()` instead.
let currentPos = { clientX: 0, clientY: 0 };

function startPointerAtCenter(elm: HTMLElement) {
  const box = elm.getBoundingClientRect();
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  currentPos = { clientX: centerX, clientY: centerY };
  return new PointerEvent('pointerdown', {
    bubbles: true,
    ...currentPos,
  });
}

function createPointerMoveEvent({
  movementX = 0,
  movementY = 0,
}: {
  movementX?: number;
  movementY?: number;
}) {
  currentPos = {
    clientX: currentPos.clientX + movementX,
    clientY: currentPos.clientY + movementY,
  };
  return new PointerEvent('pointermove', {
    bubbles: true,
    ...currentPos,
    movementX,
    movementY,
  });
}
