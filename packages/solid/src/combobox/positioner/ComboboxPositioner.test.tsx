import {
  flushMicrotasks,
  wait,
  isJSDOM,
  describeConformance,
  createRenderer,
  positionerConformanceTests,
} from '#test-utils';
import { createSignal } from 'solid-js';
import { expect, describe, it } from 'vitest';
import { screen, waitFor } from '@solidjs/testing-library';
import { createRef } from '../../solid-utils/refs';
import { Combobox } from '../index';

positionerConformanceTests({
  render: createRenderer().render,
  stableState: false,
  createComponent: ({ root, trigger, positioner, popup }) => (
    <Combobox.Root {...root}>
      <Combobox.Input {...trigger} />
      <Combobox.Portal>
        <Combobox.Positioner {...positioner}>
          <Combobox.Popup {...popup}>Popup</Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  ),
});

describe('<Combobox.Positioner />', () => {
  const { render: renderUpstream } = createRenderer();

  describeConformance(
    (props) => <Combobox.Positioner {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) =>
        renderUpstream(() => (
          <Combobox.Root open>
            <Combobox.Portal>{node()}</Combobox.Portal>
          </Combobox.Root>
        )),
    }),
  );

  it('should not lock body scroll when controlled value={[]} triggers a re-render', async () => {
    const [value, setValue] = createSignal<string[]>([]);
    await renderUpstream(() => (
      <Combobox.Root multiple value={value()}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner />
        </Combobox.Portal>
      </Combobox.Root>
    ));
    setValue([]);
    await flushMicrotasks();
    // ScrollLocker waits for a task before applying body styles.
    await wait(0);
    for (const element of [document.body, document.documentElement]) {
      expect(element.style.overflowX).not.toBe('hidden');
      expect(element.style.overflowY).not.toBe('hidden');
    }
  });

  // https://github.com/mui/base-ui/issues/5118
  it.skipIf(isJSDOM)(
    'keeps the popup on the preferred side when its capped height fits below tall content',
    async () => {
      const items = Array.from({ length: 40 }, (_, index) => `item-${index}`);

      await renderUpstream(
        // Anchor fixed near the bottom of the viewport: less room below than above,
        // but still more than the List's capped height.
        () => (
          <div style={{ position: 'fixed', bottom: '120px', left: '100px' }}>
            <Combobox.Root open items={items}>
              <Combobox.Input />
              <Combobox.Portal>
                <Combobox.Positioner data-testid="positioner" side="bottom" sideOffset={0}>
                  <Combobox.Popup>
                    <Combobox.List
                      style={{
                        'max-height': 'min(80px, var(--available-height))',
                        'overflow-y': 'auto',
                      }}
                    >
                      {(item: string) => (
                        <Combobox.Item value={item} style={{ height: '30px' }}>
                          {item}
                        </Combobox.Item>
                      )}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </div>
        ),
      );

      // The 40-item list (~1200px) overflows the room below the anchor, but the List is
      // capped to 80px which fits. The `--available-height` var must be seeded before
      // `size()` runs, otherwise `min(80px, var(--available-height))` is invalid on the
      // first `flip()` pass, the list is measured at full height, and the popup flips up.
      await waitFor(() => {
        expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', 'bottom');
      });
    },
  );

  describe.skipIf(isJSDOM)('default anchor', () => {
    it('uses the input when input group is absent', async () => {
      const inputWidth = 120;
      const triggerWidth = 240;
      let anchorWidth = 0;
      const inputRef = createRef<HTMLInputElement>();

      await renderUpstream(() => (
        <Combobox.Root open>
          <Combobox.Input ref={inputRef} style={{ width: `${inputWidth}px` }} />
          <Combobox.Trigger style={{ width: `${triggerWidth}px` }}>Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner
              sideOffset={(data) => {
                anchorWidth = data.anchor.width;
                return 0;
              }}
            >
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="One">One</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      await waitFor(() => {
        expect(anchorWidth).toBeCloseTo(inputRef.current!.getBoundingClientRect().width, 0);
      });
      expect(anchorWidth).not.toBeCloseTo(triggerWidth, 0);
    });

    it('uses the input group when present', async () => {
      const inputGroupWidth = 240;
      const inputWidth = 120;
      let anchorWidth = 0;

      await renderUpstream(() => (
        <Combobox.Root open>
          <Combobox.InputGroup style={{ width: `${inputGroupWidth}px` }}>
            <Combobox.Input style={{ width: `${inputWidth}px` }} />
            <Combobox.Trigger>Open</Combobox.Trigger>
          </Combobox.InputGroup>
          <Combobox.Portal>
            <Combobox.Positioner
              sideOffset={(data) => {
                anchorWidth = data.anchor.width;
                return 0;
              }}
            >
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="One">One</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      await waitFor(() => {
        expect(anchorWidth).toBeCloseTo(inputGroupWidth, 0);
      });
    });
  });
});
