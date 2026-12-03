import {
  captureRenderError,
  renderWithProps,
  act,
  createRenderer,
  describeConformance,
} from '#test-utils';
import { afterEach, expect, vi, describe, it } from 'vitest';

import { screen } from '@solidjs/testing-library';
import { Menu } from '@base-ui/solid/menu';
import { MenuGroupContext } from '../group/MenuGroupContext';

const testContext: MenuGroupContext = () => {};

describe('<Menu.GroupLabel />', () => {
  const { render } = createRenderer();

  afterEach(async () => {
    await act(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        }),
    );
  });

  describeConformance(
    (props) => <Menu.GroupLabel {...props} />,
    () => ({
      render: (node) => {
        return render(() => <MenuGroupContext value={testContext}>{node()}</MenuGroupContext>);
      },
      refInstanceof: window.HTMLDivElement,
    }),
  );

  it('throws when rendered outside Menu.Group or Menu.RadioGroup', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Menu.GroupLabel />)).toThrow(
        'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('a11y attributes', () => {
    it('is hidden from the accessibility tree by default', async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel>Test group</Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const groupLabel = screen.getByText('Test group');
      expect(groupLabel).toHaveAttribute('aria-hidden', 'true');
    });

    it('allows overriding aria-hidden', async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel aria-hidden={undefined}>Test group</Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const groupLabel = screen.getByText('Test group');
      expect(groupLabel).not.toHaveAttribute('aria-hidden');
    });

    it("should reference the generated id in Group's `aria-labelledby`", async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel>Test group</Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const group = screen.getByRole('group');
      const groupLabel = screen.getByText('Test group');

      expect(group).toHaveAttribute('aria-labelledby', groupLabel.id);
    });

    it("should reference the provided id in Group's `aria-labelledby`", async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel id="test-group">Test group</Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const group = screen.getByRole('group');
      expect(group).toHaveAttribute('aria-labelledby', 'test-group');
    });

    it("should reference the generated id in RadioGroup's `aria-labelledby`", async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup>
                  <Menu.GroupLabel>Test group</Menu.GroupLabel>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const radioGroup = screen.getByRole('group');
      const groupLabel = screen.getByText('Test group');

      expect(radioGroup).toHaveAttribute('aria-labelledby', groupLabel.id);
    });

    it("should reference the provided id in RadioGroup's `aria-labelledby`", async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup>
                  <Menu.GroupLabel id="test-group">Test group</Menu.GroupLabel>
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const radioGroup = screen.getByRole('group');
      expect(radioGroup).toHaveAttribute('aria-labelledby', 'test-group');
    });

    it('should support GroupLabel when RadioGroup is rendered as Group', async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group
                  render={(props) => (
                    <Menu.RadioGroup
                      {...props}
                      style={
                        typeof props.style === 'object' || typeof props.style === 'string'
                          ? props.style
                          : undefined
                      }
                    />
                  )}
                >
                  <Menu.GroupLabel>Test group</Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const radioGroup = screen.getByRole('group');
      const groupLabel = screen.getByText('Test group');

      expect(radioGroup).toHaveAttribute('aria-labelledby', groupLabel.id);
    });

    it('does not let an older label cleanup clear a newer label', async () => {
      function Test(props: { labels: 'old' | 'both' | 'new' }) {
        return (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Group>
                    {props.labels !== 'new' && (
                      <Menu.GroupLabel id="old-label">Old</Menu.GroupLabel>
                    )}
                    {props.labels !== 'old' && (
                      <Menu.GroupLabel id="new-label">New</Menu.GroupLabel>
                    )}
                  </Menu.Group>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        );
      }

      const { setProps } = await renderWithProps(render, Test, { labels: 'old' });

      const group = screen.getByRole('group');
      expect(group).toHaveAttribute('aria-labelledby', 'old-label');

      await setProps({ labels: 'both' });
      expect(group).toHaveAttribute('aria-labelledby', 'new-label');

      await setProps({ labels: 'new' });
      expect(group).toHaveAttribute('aria-labelledby', 'new-label');
    });
  });

  describe('prop: render', () => {
    it('labels the group with the id of the render element', async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel render="div" id="custom">
                    Test group
                  </Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      expect(screen.getByText('Test group')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately omitted from packages/react/src/menu/group-label/MenuGroupLabel.test.tsx:
    // Solid render callbacks are opaque, so the parent cannot inspect an id removed by the callback.
    // eslint-disable-next-line vitest/no-disabled-tests -- permanent React JSX introspection difference, retained for upstream tracking
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await render(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group>
                  <Menu.GroupLabel render="div" id={undefined}>
                    Test group
                  </Menu.GroupLabel>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      expect(screen.getByText('Test group')).not.toHaveAttribute('id');
      expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
    });
  });
});
