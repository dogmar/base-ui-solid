import {
  renderWithProps,
  act,
  isJSDOM,
  captureRenderError,
  createRenderer,
  describeConformance,
} from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { createRenderEffect, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { createRef, applyRef } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';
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

describe('<Tabs.Tab />', () => {
  const { render: renderUpstream } = createRenderer();
  describe('prop: nativeButton', () => {
    it('renders as an anchor and toggles selection when `nativeButton` is false', async () => {
      render(() => (
        <Tabs.Root defaultValue="overview">
          <Tabs.List>
            <Tabs.Tab nativeButton={false} render="a" href="#overview" value="overview">
              Overview
            </Tabs.Tab>
            <Tabs.Tab nativeButton={false} render="a" href="#details" value="details">
              Details
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ));
      await settle();

      const tabs = screen.getAllByRole('tab');
      expect(tabs[0].tagName).toBe('A');
      expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
      expect(tabs[1]).toHaveAttribute('aria-selected', 'false');

      await userEvent.click(tabs[1]);
      await settle();

      expect(tabs[0]).toHaveAttribute('aria-selected', 'false');
      expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    });

    // React Router Link relies on a React router provider. Solid tests the custom anchor renderer below.
    it.todo('renders a react-router Link');

    it('settles when the rendered component recreates its merged ref', async () => {
      await renderUpstream(() => (
        <Tabs.Root defaultValue="overview">
          <Tabs.List>
            <Tabs.Tab
              nativeButton={false}
              render={(props) => <UnstableRefTab {...props} href="#overview" />}
              value="overview"
            >
              Overview
            </Tabs.Tab>
            <Tabs.Tab
              nativeButton={false}
              render={(props) => <UnstableRefTab {...props} href="#details" />}
              value="details"
            >
              Details
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ));

      expect(screen.getAllByRole('tab').map((tab) => tab.tabIndex)).toEqual([0, -1]);
    });
  });

  it('throws a descriptive error when rendered outside <Tabs.List>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <Tabs.Root>
            <Tabs.Tab value="1" />
          </Tabs.Root>
        )),
      ).toThrow(
        'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('pointer interaction', () => {
    function TwoTabs(props: {
      onValueChange?: Tabs.Root.Props['onValueChange'];
      disabledSecond?: boolean;
    }) {
      return (
        <Tabs.Root defaultValue={0} onValueChange={props.onValueChange}>
          <Tabs.List activateOnFocus>
            <Tabs.Tab value={0}>One</Tabs.Tab>
            <Tabs.Tab value={1} disabled={props.disabledSecond}>
              Two
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      );
    }

    it('does not re-commit the value when the active tab is pressed', async () => {
      const handleValueChange = vi.fn();
      render(() => <TwoTabs onValueChange={handleValueChange} />);
      await settle();

      const [firstTab] = screen.getAllByRole('tab');
      await userEvent.pointer({ keys: '[MouseLeft]', target: firstTab });
      await settle();

      expect(handleValueChange).not.toHaveBeenCalled();
      expect(firstTab).toHaveAttribute('aria-selected', 'true');
    });

    it('does not activate a disabled tab that is pressed and focused', async () => {
      const handleValueChange = vi.fn();
      render(() => <TwoTabs onValueChange={handleValueChange} disabledSecond />);
      await settle();

      const [firstTab, secondTab] = screen.getAllByRole('tab');
      await userEvent.pointer({ keys: '[MouseLeft]', target: secondTab });
      // Disabled tabs stay focusable, and `activateOnFocus` must not select them.
      secondTab.focus();
      await settle();

      expect(secondTab).toHaveFocus();
      expect(handleValueChange).not.toHaveBeenCalled();
      expect(firstTab).toHaveAttribute('aria-selected', 'true');
      expect(secondTab).toHaveAttribute('aria-selected', 'false');
    });

    it('does not activate a tab focused by a held secondary-button press', async () => {
      const handleValueChange = vi.fn();
      render(() => <TwoTabs onValueChange={handleValueChange} />);
      await settle();

      const [, secondTab] = screen.getAllByRole('tab');
      await userEvent.pointer({ keys: '[MouseRight>]', target: secondTab });
      secondTab.focus();
      await settle();

      expect(handleValueChange).not.toHaveBeenCalled();
      expect(secondTab).toHaveAttribute('aria-selected', 'false');
    });

    it('activates on focus again once a secondary-button press has ended', async () => {
      const handleValueChange = vi.fn();
      render(() => <TwoTabs onValueChange={handleValueChange} />);
      await settle();

      const [firstTab, secondTab] = screen.getAllByRole('tab');
      await userEvent.pointer({ keys: '[MouseRight]', target: secondTab });
      await settle();

      expect(handleValueChange).not.toHaveBeenCalled();

      firstTab.focus();
      await settle();
      await userEvent.keyboard('{ArrowRight}');
      await settle();

      expect(handleValueChange).toHaveBeenCalledTimes(1);
      expect(secondTab).toHaveAttribute('aria-selected', 'true');
    });

    it('activates on focus again once a secondary-button press is cancelled', async () => {
      const handleValueChange = vi.fn();
      render(() => <TwoTabs onValueChange={handleValueChange} />);
      await settle();

      const [firstTab, secondTab] = screen.getAllByRole('tab');
      fireEvent.pointerDown(secondTab, { button: 2 });
      fireEvent.pointerCancel(secondTab);
      await settle();

      firstTab.focus();
      await settle();
      await userEvent.keyboard('{ArrowRight}');
      await settle();

      expect(handleValueChange).toHaveBeenCalledTimes(1);
      expect(secondTab).toHaveAttribute('aria-selected', 'true');
    });
  });

  describe('keyboard activation', () => {
    it.each([
      { label: 'Enter', key: '{Enter}' },
      { label: 'Space', key: ' ' },
    ])('activates the focused tab with $label when `activateOnFocus` is false', async ({ key }) => {
      render(() => (
        <Tabs.Root defaultValue={0}>
          <Tabs.List>
            <Tabs.Tab value={0}>One</Tabs.Tab>
            <Tabs.Tab value={1}>Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ));
      await settle();

      const [firstTab, secondTab] = screen.getAllByRole('tab');
      firstTab.focus();
      await settle();
      await userEvent.keyboard('{ArrowRight}');
      await settle();

      expect(secondTab).toHaveFocus();
      expect(secondTab).toHaveAttribute('aria-selected', 'false');

      await userEvent.keyboard(key);
      await settle();

      expect(secondTab).toHaveAttribute('aria-selected', 'true');
      expect(firstTab).toHaveAttribute('aria-selected', 'false');
    });

    it.each([
      ['Enter', '{Enter}'],
      ['Space', ' '],
    ])('activates the focused tab with %s when `activateOnFocus` is false', async (_label, key) => {
      const { user } = await renderUpstream(() => (
        <Tabs.Root defaultValue={0}>
          <Tabs.List>
            <Tabs.Tab value={0}>One</Tabs.Tab>
            <Tabs.Tab value={1}>Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ));

      const [firstTab, secondTab] = screen.getAllByRole('tab');
      await act(async () => {
        firstTab.focus();
      });
      await user.keyboard('{ArrowRight}');

      expect(secondTab).toHaveFocus();
      expect(secondTab).toHaveAttribute('aria-selected', 'false');

      await user.keyboard(key);

      expect(secondTab).toHaveAttribute('aria-selected', 'true');
      expect(firstTab).toHaveAttribute('aria-selected', 'false');
    });
  });

  describeConformance(
    (props) => <Tabs.Tab value="1" {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
      render: (node) =>
        render(() => (
          <Tabs.Root>
            <Tabs.List>{node()}</Tabs.List>
          </Tabs.Root>
        )),
    }),
  );

  describe('prop: render', () => {
    it('labels the panel with the id of the render element', async () => {
      await renderUpstream(() => (
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one" render="button" id="custom">
              Tab
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="one">Panel</Tabs.Panel>
        </Tabs.Root>
      ));

      expect(screen.getByRole('tab')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/tabs/tab/TabsTab.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one" render="button" id={undefined}>
              Tab
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="one">Panel</Tabs.Panel>
        </Tabs.Root>
      ));

      expect(screen.getByRole('tab')).not.toHaveAttribute('id');
      expect(screen.getByRole('tabpanel')).not.toHaveAttribute('aria-labelledby');
    });
  });

  describe('state', () => {
    it.skipIf(isJSDOM)('exposes tab activation direction through the render prop', async () => {
      const tabRenderMock = vi.fn();

      const { setProps } = await renderWithProps<Tabs.Root.Props & { 'data-testid'?: string }>(
        renderUpstream,
        Tabs.Root,
        {
          value: 0,
          get children() {
            return (
              <>
                {' '}
                <Tabs.List>
                  <Tabs.Tab
                    value={0}
                    render={(props, state) => {
                      createRenderEffect(
                        () => ({ value: 0, ...state }),
                        (snapshot) => {
                          tabRenderMock(snapshot);
                        },
                      );
                      return <button {...props} />;
                    }}
                  >
                    Tab 0
                  </Tabs.Tab>
                  <Tabs.Tab
                    value={1}
                    render={(props, state) => {
                      createRenderEffect(
                        () => ({ value: 1, ...state }),
                        (snapshot) => {
                          tabRenderMock(snapshot);
                        },
                      );
                      return <button {...props} />;
                    }}
                  >
                    Tab 1
                  </Tabs.Tab>
                </Tabs.List>{' '}
              </>
            );
          },
        },
      );

      tabRenderMock.mockClear();

      await setProps({ value: 1 });

      expect(
        tabRenderMock.mock.calls.some(
          ([state]) =>
            state.value === 1 && state.active === true && state.tabActivationDirection === 'right',
        ),
      ).toBe(true);
    });
  });
});

function UnstableRefTab(props: HTMLProps<HTMLAnchorElement>) {
  const internalRef = createRef<HTMLAnchorElement>();
  return <a {...props} ref={(node) => applyRef([props.ref, internalRef], node)} />;
}
