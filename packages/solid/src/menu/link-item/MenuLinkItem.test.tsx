import { createSignal, flush } from 'solid-js';
import { createRenderer, isJSDOM, describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Menu.LinkItem />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an anchor with role="menuitem"', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem data-testid="link" href="#test">
                Link
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const link = screen.getByTestId('link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('role', 'menuitem');
    expect(link).toHaveAttribute('href', '#test');
  });

  it('participates in keyboard navigation and does not close the menu by default', async () => {
    const onClick = vi.fn((event: MouseEvent) => event.preventDefault());
    const user = userEvent.setup();
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item data-testid="item">1</Menu.Item>
              <Menu.LinkItem data-testid="link" href="#test" onClick={onClick}>
                Link
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    const link = screen.getByTestId('link');
    await waitFor(() => {
      expect(link).toHaveFocus();
    });
    expect(link).toHaveAttribute('data-highlighted');

    fireEvent.click(link);
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalled();
    expect(screen.getByRole('menu')).not.toBeNull();
  });

  describeConformance(
    (props) => <Menu.LinkItem {...props} />,
    () => ({
      refInstanceof: window.HTMLAnchorElement,
      render: (node) => {
        return render(() => <Menu.Root open>{node()}</Menu.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  describe('rendering links', () => {
    // React Router consumes React context. Exercise the keyboard contract with native links.
    it.todo('react-router <Link> activates with Enter and Space');
    function Links(props: { first: string; second: string }) {
      const [path, setPath] = createSignal('/');
      function navigate(event: MouseEvent) {
        event.preventDefault();
        setPath((event.currentTarget as HTMLAnchorElement).getAttribute('href')!);
      }
      return (
        <>
          <div data-testid="location">{path()}</div>
          <div>{path() === '/' ? 'page one' : 'page two'}</div>
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.LinkItem render="a" href="/" onClick={navigate}>
                    {props.first}
                  </Menu.LinkItem>
                  <Menu.LinkItem render="a" href="/two" onClick={navigate}>
                    {props.second}
                  </Menu.LinkItem>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </>
      );
    }
    it.skipIf(isJSDOM)('a link activates with Enter and Space', async () => {
      const { user } = await renderUpstream(() => <Links first="link 1" second="link 2" />);

      const [link1, link2] = screen.getAllByRole('menuitem');

      const locationDisplay = screen.getByTestId('location');

      expect(screen.getByText(/page one/i)).not.toBe(null);

      expect(locationDisplay).toHaveTextContent('/');

      link2.focus();

      await waitFor(() => {
        expect(link2).toHaveFocus();
      });

      await user.keyboard('[Enter]');

      expect(locationDisplay).toHaveTextContent('/two');

      expect(screen.getByText(/page two/i)).not.toBe(null);

      link1.focus();

      await waitFor(() => {
        expect(link1).toHaveFocus();
      });

      await user.keyboard('[Enter]');

      expect(screen.getByText(/page one/i)).not.toBe(null);

      expect(locationDisplay).toHaveTextContent('/');

      link2.focus();

      await waitFor(() => {
        expect(link2).toHaveFocus();
      });

      await user.keyboard('[Space]');

      expect(locationDisplay).toHaveTextContent('/two');

      expect(screen.getByText(/page two/i)).not.toBe(null);

      link1.focus();

      await waitFor(() => {
        expect(link1).toHaveFocus();
      });

      await user.keyboard('[Space]');

      expect(screen.getByText(/page one/i)).not.toBe(null);

      expect(locationDisplay).toHaveTextContent('/');
    });

    it.skipIf(isJSDOM)(
      'does not navigate when Space is pressed during an active typeahead session',
      async () => {
        const { user } = await renderUpstream(() => <Links first="Item One" second="Item Two" />);

        const [link1, link2] = screen.getAllByRole('menuitem');
        const locationDisplay = screen.getByTestId('location');

        link1.focus();

        await waitFor(() => {
          expect(link1).toHaveFocus();
        });

        await user.keyboard('Item T');

        await waitFor(() => {
          expect(link2).toHaveFocus();
        });

        expect(locationDisplay).toHaveTextContent('/');

        await user.keyboard('[Space]');
        expect(locationDisplay).toHaveTextContent('/');
      },
    );
  });
});
