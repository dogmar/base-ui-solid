import type { JSX } from '@solidjs/web';

import { act, renderWithProps, createRenderer, isJSDOM, describeConformance } from '#test-utils';

import { waitFor, render, screen } from '@solidjs/testing-library';

import { expect, describe, it } from 'vitest';

import { flush } from 'solid-js';

import { getCssDimensions } from '../../utils/getCssDimensions';

import { Tabs } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Tabs.Indicator />', () => {
  const { render: renderUpstream } = createRenderer();
  it('exposes null active tab state when the selected value has no matching tab', async () => {
    let capturedState: Tabs.Indicator.State | undefined;

    render(() => (
      <Tabs.Root value="missing">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator
            render={(props, state) => {
              capturedState = state;
              return <span data-testid="bubble" {...props} />;
            }}
          />
        </Tabs.List>
      </Tabs.Root>
    ));
    await settle();

    expect(capturedState).not.toBe(undefined);
    expect(capturedState!.activeTabPosition).toBe(null);
    expect(capturedState!.activeTabSize).toBe(null);
    expect(screen.getByTestId('bubble')).toHaveAttribute('hidden');
  });

  it('does not render when the root value is null', async () => {
    const { container } = render(() => (
      <Tabs.Root value={null}>
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ));
    await settle();

    expect(screen.queryByTestId('indicator')).toBe(null);
    // eslint-disable-next-line testing-library/no-container -- Verify that an inactive indicator leaves no DOM element.
    expect(container.querySelector('span')).toBe(null);
  });

  // This Solid-specific case checks the zero-geometry fallback; browser layout has real dimensions.
  it.skipIf(!isJSDOM)('sets the active tab CSS variables when a tab is selected', async () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ));
    await settle();

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('role', 'presentation');
    // jsdom reports zero dimensions; the variables are still published.
    expect(indicator.style.getPropertyValue('--active-tab-left')).toBe('0px');
    expect(indicator.style.getPropertyValue('--active-tab-width')).toBe('0px');
    expect(indicator.style.getPropertyValue('--active-tab-height')).toBe('0px');
    // With zero measured dimensions the indicator stays hidden.
    expect(indicator).toHaveAttribute('hidden');
  });

  it('sets tabs state data attributes', async () => {
    render(() => (
      <Tabs.Root defaultValue="one" orientation="vertical">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ));
    await settle();

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-orientation', 'vertical');
    expect(indicator).toHaveAttribute('data-activation-direction', 'none');
  });

  describeConformance(
    (props) => <Tabs.Indicator {...props} />,
    () => ({
      render: (node) => {
        return render(() => (
          <Tabs.Root defaultValue={1}>
            <Tabs.List>
              <Tabs.Tab value={1} />
              {node()}
            </Tabs.List>
          </Tabs.Root>
        ));
      },
      refInstanceof: window.HTMLSpanElement,
      testRenderPropWith: 'div',
    }),
  );

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('rendering', () => {
      it('should not render when no tab is active', async () => {
        await renderUpstream(() => (
          <Tabs.Root value={null}>
            <Tabs.List>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        ));

        expect(screen.queryByTestId('bubble')).toBe(null);
      });
    });
  });
});

describe('<Tabs.Indicator /> upstream layout', () => {
  const { render } = createRenderer();
  describe.skipIf(isJSDOM)('rendering', () => {
    function expectSize(actual: string, expected: number) {
      const actualNumber = parseFloat(actual);
      expect(Math.abs(actualNumber - expected)).toBeLessThanOrEqual(0.01);
    }

    function expectBubblePositionVariables(
      bubble: HTMLElement,
      tabList: HTMLElement,
      activeTab: HTMLElement,
    ) {
      const tabRect = activeTab.getBoundingClientRect();
      const tabListRect = tabList.getBoundingClientRect();
      const { width: tabWidth, height: tabHeight } = getCssDimensions(activeTab);
      const { width: tabListWidth, height: tabListHeight } = getCssDimensions(tabList);
      const scaleX = tabListWidth > 0 ? tabListRect.width / tabListWidth : 1;
      const scaleY = tabListHeight > 0 ? tabListRect.height / tabListHeight : 1;

      const relativeLeft =
        (tabRect.left - tabListRect.left) / scaleX + tabList.scrollLeft - tabList.clientLeft;
      const relativeTop =
        (tabRect.top - tabListRect.top) / scaleY + tabList.scrollTop - tabList.clientTop;
      const relativeRight = tabList.scrollWidth - relativeLeft - tabWidth;
      const relativeBottom = tabList.scrollHeight - relativeTop - tabHeight;

      const bubbleComputedStyle = window.getComputedStyle(bubble);
      const actualLeft = bubbleComputedStyle.getPropertyValue('--active-tab-left');
      const actualRight = bubbleComputedStyle.getPropertyValue('--active-tab-right');
      const actualTop = bubbleComputedStyle.getPropertyValue('--active-tab-top');
      const actualBottom = bubbleComputedStyle.getPropertyValue('--active-tab-bottom');
      const actualWidth = bubbleComputedStyle.getPropertyValue('--active-tab-width');
      const actualHeight = bubbleComputedStyle.getPropertyValue('--active-tab-height');

      expectSize(actualLeft, relativeLeft);
      expectSize(actualRight, relativeRight);
      expectSize(actualTop, relativeTop);
      expectSize(actualBottom, relativeBottom);
      expectSize(actualWidth, tabWidth);
      expectSize(actualHeight, tabHeight);
    }

    // Styles that turn the indicator into a box laid over the active tab using the CSS
    // variables it exposes — mirrors how consumers position it (see the demos).
    const STYLED_INDICATOR_CSS = `
      [data-testid="bubble"] {
        position: absolute;
        top: 0;
        left: 0;
        width: var(--active-tab-width);
        height: var(--active-tab-height);
        transform: translate(var(--active-tab-left), var(--active-tab-top));
      }
    `;

    // Activates the last tab on purpose: its offset is non-zero, so if the rect-based path
    // were (wrongly) used under rotation the indicator would land visibly off. The first
    // tab sits at (0, 0) and would be matched even by the buggy math.
    function renderTransformedTabs(
      wrapperStyle: JSX.CSSProperties,
      tabsListStyle: JSX.CSSProperties = { display: 'flex', position: 'relative' },
    ) {
      return render(() => (
        <>
          <style>{STYLED_INDICATOR_CSS}</style>
          <div style={wrapperStyle}>
            <Tabs.Root value={3}>
              <Tabs.List style={tabsListStyle}>
                <Tabs.Tab value={1} style={{ width: '80px', height: '32px' }}>
                  One
                </Tabs.Tab>
                <Tabs.Tab value={2} style={{ width: '80px', height: '32px' }}>
                  Two
                </Tabs.Tab>
                <Tabs.Tab value={3} style={{ width: '80px', height: '32px' }}>
                  Three
                </Tabs.Tab>
                <Tabs.Indicator data-testid="bubble" />
              </Tabs.List>
            </Tabs.Root>
          </div>
        </>
      ));
    }

    function waitForEdgesToMatch(
      edge: 'left' | 'top' | 'right' | 'bottom',
      bubble: HTMLElement,
      activeTab: HTMLElement,
    ) {
      return waitFor(() => {
        const bubbleRect = bubble.getBoundingClientRect();
        const tabRect = activeTab.getBoundingClientRect();
        expect(Math.abs(bubbleRect[edge] - tabRect[edge])).toBeLessThanOrEqual(1);
      });
    }

    // Waits until the rendered indicator's box coincides with the active tab's box.
    // Both share the ancestor transform, so when the indicator is positioned correctly
    // their on-screen rects coincide — regardless of the transform.
    async function waitForBubbleToOverlapActiveTab(bubble: HTMLElement, activeTab: HTMLElement) {
      await waitForEdgesToMatch('left', bubble, activeTab);
      await waitForEdgesToMatch('top', bubble, activeTab);
      await waitForEdgesToMatch('right', bubble, activeTab);
      await waitForEdgesToMatch('bottom', bubble, activeTab);
    }

    it('should set CSS variables corresponding to the active tab', async () => {
      await render(() => (
        <Tabs.Root value={2}>
          <Tabs.List>
            <Tabs.Tab value={1}>One</Tabs.Tab>
            <Tabs.Tab value={2}>Two</Tabs.Tab>
            <Tabs.Tab value={3}>Three</Tabs.Tab>
            <Tabs.Indicator data-testid="bubble" />
          </Tabs.List>
        </Tabs.Root>
      ));

      const bubble = screen.getByTestId('bubble');
      const tabs = screen.getAllByRole('tab');
      const activeTab = tabs[1];
      const tabList = screen.getByRole('tablist');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('should update the position and movement variables when the active tab changes', async () => {
      const { setProps } = await renderWithProps<Tabs.Root.Props>(
        render,
        (props) => (
          <Tabs.Root value={props.value} style={props.style}>
            <>
              {' '}
              <Tabs.List>
                <Tabs.Tab value={1}>One</Tabs.Tab>
                <Tabs.Tab value={2}>Two</Tabs.Tab>
                <Tabs.Tab value={3}>Three</Tabs.Tab>
                <Tabs.Indicator data-testid="bubble" />
              </Tabs.List>{' '}
            </>
          </Tabs.Root>
        ),
        { value: 2 },
      );

      await setProps({ value: 3 });

      const bubble = screen.getByTestId('bubble');
      const tabs = screen.getAllByRole('tab');
      let activeTab = tabs[2];
      const tabList = screen.getByRole('tablist');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });

      await setProps({ value: 1 });
      activeTab = tabs[0];
      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('should update the position variables when the tab list is resized', async () => {
      const { setProps } = await renderWithProps<Tabs.Root.Props>(
        render,
        (props) => (
          <Tabs.Root value={props.value} style={props.style}>
            <>
              {' '}
              <Tabs.List style={{ display: 'flex' }}>
                <Tabs.Tab value={1} style={{ flex: '1 1 auto' }}>
                  One
                </Tabs.Tab>
                <Tabs.Tab value={2} style={{ flex: '1 1 auto' }}>
                  Two
                </Tabs.Tab>
                <Tabs.Indicator data-testid="bubble" />
              </Tabs.List>{' '}
            </>
          </Tabs.Root>
        ),
        { value: 1, style: { width: '400px' } },
      );

      const bubble = screen.getByTestId('bubble');
      const tabs = screen.getAllByRole('tab');
      const activeTab = tabs[0];
      const tabList = screen.getByRole('tablist');

      expectBubblePositionVariables(bubble, tabList, activeTab);

      await setProps({
        style: { width: '800px' },
      });

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('should account for scroll and border when the tab list is transformed', async () => {
      await render(() => (
        <div style={{ transform: 'scale(1.5)' }}>
          <Tabs.Root value={3}>
            <Tabs.List
              data-testid="tab-list"
              style={{
                width: '240px',
                display: 'flex',
                gap: '8px',
                'overflow-x': 'auto',
                border: '6px solid black',
                padding: '4px',
              }}
            >
              <Tabs.Tab value={1} style={{ flex: '0 0 120px' }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ flex: '0 0 120px' }}>
                Two
              </Tabs.Tab>
              <Tabs.Tab value={3} style={{ flex: '0 0 120px' }}>
                Three
              </Tabs.Tab>
              <Tabs.Tab value={4} style={{ flex: '0 0 120px' }}>
                Four
              </Tabs.Tab>
              <Tabs.Tab value={5} style={{ flex: '0 0 120px' }}>
                Five
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </div>
      ));

      const bubble = screen.getByTestId('bubble');
      const tabList = screen.getByTestId('tab-list');
      const activeTab = screen.getAllByRole('tab')[2];

      tabList.scrollLeft = 80;

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('accounts for a scrolled container between the tab list and the active tab', async () => {
      await render(() => (
        <>
          <style>{STYLED_INDICATOR_CSS}</style>
          <Tabs.Root value={3}>
            <Tabs.List style={{ display: 'flex', position: 'relative' }}>
              {/* 240px of tabs inside a 200px viewport, so the container scrolls by 40px. */}
              <div
                data-testid="scroller"
                style={{ display: 'flex', width: '200px', 'overflow-x': 'auto' }}
              >
                <Tabs.Tab value={1} style={{ width: '80px', height: '32px', 'flex-shrink': 0 }}>
                  One
                </Tabs.Tab>
                <Tabs.Tab value={2} style={{ width: '80px', height: '32px', 'flex-shrink': 0 }}>
                  Two
                </Tabs.Tab>
                <Tabs.Tab value={3} style={{ width: '80px', height: '32px', 'flex-shrink': 0 }}>
                  Three
                </Tabs.Tab>
              </div>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </>
      ));

      const scroller = screen.getByTestId('scroller');
      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      scroller.scrollLeft = 40;
      // Scrolling on its own doesn't notify the indicator — only tab resizes do — so nudge the
      // active tab to flush the scrolled position through a recomputation.
      activeTab.style.width = '84px';

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
    });

    it('overlays the active tab when an ancestor has a 2D rotation', async () => {
      await renderTransformedTabs({ transform: 'rotate(40deg)' });

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('overlays the active tab when an ancestor has a size-preserving flip', async () => {
      await renderTransformedTabs({ transform: 'scaleX(-1)' });

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('sets transformed offsets relative to the tab list when the list is not the offset parent', async () => {
      await renderTransformedTabs(
        { position: 'relative', transform: 'rotate(40deg)' },
        { display: 'flex', 'margin-left': '40px' },
      );

      const bubble = screen.getByTestId('bubble');

      await waitFor(() => {
        const bubbleComputedStyle = window.getComputedStyle(bubble);
        expectSize(bubbleComputedStyle.getPropertyValue('--active-tab-left'), 160);
      });
      await waitFor(() => {
        const bubbleComputedStyle = window.getComputedStyle(bubble);
        expectSize(bubbleComputedStyle.getPropertyValue('--active-tab-top'), 0);
      });
    });

    it('overlays the active tab when an ancestor uses the rotate longhand', async () => {
      await renderTransformedTabs({ rotate: '40deg' });

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('overlays the active tab when an ancestor uses a flipping scale longhand', async () => {
      await renderTransformedTabs({ scale: '-1 1' });

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('overlays the active tab when an ancestor has a 3D rotation (#4837)', async () => {
      await renderTransformedTabs({ transform: 'perspective(600px) rotateY(35deg)' });

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('follows the active tab when it has its own transform translation', async () => {
      await render(() => (
        <>
          <style>{STYLED_INDICATOR_CSS}</style>
          <Tabs.Root value={3}>
            <Tabs.List style={{ display: 'flex', position: 'relative' }}>
              <Tabs.Tab value={1} style={{ width: '80px', height: '32px' }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ width: '80px', height: '32px' }}>
                Two
              </Tabs.Tab>
              <Tabs.Tab
                value={3}
                style={{
                  width: '80px',
                  height: '32px',
                  transform: 'translateX(12px) translateY(4px)',
                }}
              >
                Three
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </>
      ));

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
    });

    it('follows the active tab when it uses the translate longhand', async () => {
      await render(() => (
        <>
          <style>{STYLED_INDICATOR_CSS}</style>
          <Tabs.Root value={3}>
            <Tabs.List style={{ display: 'flex', position: 'relative' }}>
              <Tabs.Tab value={1} style={{ width: '80px', height: '32px' }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ width: '80px', height: '32px' }}>
                Two
              </Tabs.Tab>
              <Tabs.Tab value={3} style={{ width: '80px', height: '32px', translate: '12px 4px' }}>
                Three
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </>
      ));

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
    });

    it('follows the active tab when the translate longhand uses percentages', async () => {
      await render(() => (
        <>
          <style>{STYLED_INDICATOR_CSS}</style>
          <Tabs.Root value={3}>
            <Tabs.List style={{ display: 'flex', position: 'relative' }}>
              <Tabs.Tab value={1} style={{ width: '80px', height: '32px' }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ width: '80px', height: '32px' }}>
                Two
              </Tabs.Tab>
              {/* 50% of 80px = 40px across, 25% of 32px = 8px down. */}
              <Tabs.Tab value={3} style={{ width: '80px', height: '32px', translate: '50% 25%' }}>
                Three
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </>
      ));

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[2];

      await waitForBubbleToOverlapActiveTab(bubble, activeTab);
    });

    it('updates position when a different tab resizes', async () => {
      await render(() => (
        <Tabs.Root value={2}>
          <Tabs.List
            data-testid="tab-list"
            style={{ width: '300px', display: 'flex', overflow: 'hidden' }}
          >
            <Tabs.Tab
              data-testid="first-tab"
              value={1}
              style={{ width: '100px', 'flex-shrink': 0 }}
            >
              One
            </Tabs.Tab>
            <Tabs.Tab value={2} style={{ width: '100px', 'flex-shrink': 0 }}>
              Two
            </Tabs.Tab>
            <Tabs.Tab value={3} style={{ width: '100px', 'flex-shrink': 0 }}>
              Three
            </Tabs.Tab>
            <Tabs.Indicator data-testid="bubble" />
          </Tabs.List>
        </Tabs.Root>
      ));

      const bubble = screen.getByTestId('bubble');
      const tabList = screen.getByTestId('tab-list');
      const firstTab = screen.getByTestId('first-tab');
      const activeTab = screen.getAllByRole('tab')[1];

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });

      firstTab.setAttribute('style', 'width: 140px; flex-shrink: 0;');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('keeps observing a tab whose rendered element type changes', async () => {
      function TestTabs(props: { asAnchor: boolean }) {
        return (
          <Tabs.Root value="2">
            <Tabs.List
              data-testid="tab-list"
              style={{ width: '300px', display: 'flex', overflow: 'hidden' }}
            >
              <Tabs.Tab
                data-testid="first-tab"
                value="1"
                nativeButton={!props.asAnchor}
                render={props.asAnchor ? 'a' : 'button'}
                href={props.asAnchor ? '#one' : undefined}
                style={{ width: '100px', 'flex-shrink': 0 }}
              >
                One
              </Tabs.Tab>
              <Tabs.Tab value="2" style={{ width: '100px', 'flex-shrink': 0 }}>
                Two
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        );
      }

      const { setProps } = await renderWithProps(render, TestTabs, { asAnchor: false });

      const bubble = screen.getByTestId('bubble');
      const tabList = screen.getByTestId('tab-list');
      const activeTab = screen.getAllByRole('tab')[1];

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });

      await setProps({ asAnchor: true });

      const swappedTab = screen.getByTestId('first-tab');
      expect(swappedTab.tagName).toBe('A');

      // Drain the resize entries the swap itself produces (the replaced element
      // collapses to 0x0), so the assertion below can only be satisfied by the
      // observer having followed the tab to its new element.
      await act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        });
      });

      swappedTab.setAttribute('style', 'width: 160px; flex-shrink: 0;');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, activeTab);
      });
    });

    it('falls back to offset positions when the tab list is scaled to zero', async () => {
      await render(() => (
        <div style={{ transform: 'scale(0)' }}>
          <Tabs.Root value={2}>
            <Tabs.List
              data-testid="tab-list"
              style={{
                position: 'relative',
                width: '300px',
                display: 'flex',
                overflow: 'hidden',
              }}
            >
              <Tabs.Tab value={1} style={{ width: '100px', 'flex-shrink': 0 }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ width: '100px', 'flex-shrink': 0 }}>
                Two
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        </div>
      ));

      const bubble = screen.getByTestId('bubble');
      const activeTab = screen.getAllByRole('tab')[1];

      // The collapsed bounding rects can't be divided by, so the indicator uses
      // the untransformed offsets instead of producing `NaN` positions.
      await waitFor(() => {
        const bubbleComputedStyle = window.getComputedStyle(bubble);
        expectSize(bubbleComputedStyle.getPropertyValue('--active-tab-left'), activeTab.offsetLeft);
      });

      const bubbleComputedStyle = window.getComputedStyle(bubble);
      expectSize(bubbleComputedStyle.getPropertyValue('--active-tab-top'), activeTab.offsetTop);
      expectSize(bubbleComputedStyle.getPropertyValue('--active-tab-width'), 100);
      expect(bubble).not.toHaveAttribute('hidden');
    });

    it('updates position when a new tab is inserted and then resized', async () => {
      function TestTabs(props: { insertedTabWidth: number | null }) {
        return (
          <Tabs.Root value={2}>
            <Tabs.List
              data-testid="tab-list"
              style={{ width: '320px', display: 'flex', overflow: 'hidden' }}
            >
              {props.insertedTabWidth != null && (
                <Tabs.Tab
                  data-testid="inserted-tab"
                  value={0}
                  style={{ width: `${props.insertedTabWidth}px`, 'flex-shrink': 0 }}
                >
                  Inserted
                </Tabs.Tab>
              )}
              <Tabs.Tab value={1} style={{ width: '100px', 'flex-shrink': 0 }}>
                One
              </Tabs.Tab>
              <Tabs.Tab value={2} style={{ width: '100px', 'flex-shrink': 0 }}>
                Two
              </Tabs.Tab>
              <Tabs.Tab value={3} style={{ width: '100px', 'flex-shrink': 0 }}>
                Three
              </Tabs.Tab>
              <Tabs.Indicator data-testid="bubble" />
            </Tabs.List>
          </Tabs.Root>
        );
      }

      const { setProps } = await renderWithProps<{ insertedTabWidth: number | null }>(
        render,
        TestTabs,
        { insertedTabWidth: null },
      );

      const bubble = screen.getByTestId('bubble');
      const tabList = screen.getByTestId('tab-list');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, screen.getByRole('tab', { selected: true }));
      });

      await setProps({ insertedTabWidth: 60 });

      const insertedTab = screen.getByTestId('inserted-tab');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, screen.getByRole('tab', { selected: true }));
      });

      insertedTab.setAttribute('style', 'width: 120px; flex-shrink: 0;');

      await waitFor(() => {
        expectBubblePositionVariables(bubble, tabList, screen.getByRole('tab', { selected: true }));
      });
    });

    it('updates all indicators when a different tab resizes', async () => {
      await render(() => (
        <Tabs.Root value={2}>
          <Tabs.List
            data-testid="tab-list"
            style={{ width: '300px', display: 'flex', overflow: 'hidden' }}
          >
            <Tabs.Tab
              data-testid="first-tab"
              value={1}
              style={{ width: '100px', 'flex-shrink': 0 }}
            >
              One
            </Tabs.Tab>
            <Tabs.Tab value={2} style={{ width: '100px', 'flex-shrink': 0 }}>
              Two
            </Tabs.Tab>
            <Tabs.Tab value={3} style={{ width: '100px', 'flex-shrink': 0 }}>
              Three
            </Tabs.Tab>
            <Tabs.Indicator data-testid="bubble-1" />
            <Tabs.Indicator data-testid="bubble-2" />
          </Tabs.List>
        </Tabs.Root>
      ));

      const bubble1 = screen.getByTestId('bubble-1');
      const bubble2 = screen.getByTestId('bubble-2');
      const tabList = screen.getByTestId('tab-list');
      const firstTab = screen.getByTestId('first-tab');
      const activeTab = screen.getAllByRole('tab')[1];

      await waitFor(() => {
        expectBubblePositionVariables(bubble1, tabList, activeTab);
      });
      await waitFor(() => {
        expectBubblePositionVariables(bubble2, tabList, activeTab);
      });

      firstTab.setAttribute('style', 'width: 140px; flex-shrink: 0;');

      await waitFor(() => {
        expectBubblePositionVariables(bubble1, tabList, activeTab);
      });
      await waitFor(() => {
        expectBubblePositionVariables(bubble2, tabList, activeTab);
      });
    });

    // Solid computes reactive DOM bindings without React component render passes.
    it.todo('perf: single tab resize does not fan out excessive indicator rerenders');
  });
  // Solid does not ship the React inline indicator positioning script or its CSP API.
  describe('pre-hydration script (React-only)', () => {
    it.todo('renders the inline pre-hydration script during server-side rendering');
    it.todo('inlines the script contents during server-side rendering');
    it.todo('applies the CSP nonce to the pre-hydration script');
    it.todo('keeps the script during hydration and removes it afterwards');
    it.todo('positions the indicator once a hidden streamed segment becomes visible');
    it.todo('does not resurrect the indicator when the captured tab is no longer active');
    it.todo('stops once hydration has revealed the indicator');
    it.todo('keeps observing until the active tab is fully measurable');
  });
});
