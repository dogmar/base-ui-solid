import { describe, expect, test } from 'vitest';
import { createSignal, Errored, flush, Show } from 'solid-js';
import { Portal } from '@solidjs/web';
import { render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { createRef } from '../../../solid-utils/refs';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';
import { FloatingFocusManager } from '../focus/FloatingFocusManager';
import { FloatingPortal } from './FloatingPortal';
import { FloatingPortalLite } from './FloatingPortalLite';
import type { UseFloatingPortalNodeProps } from './FloatingPortal';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function App(props: { container?: UseFloatingPortalNodeProps['container'] }) {
  const [open, setOpen] = createSignal(false);
  const { refs } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: (nextOpen) => setOpen(nextOpen),
  });

  return (
    <>
      <button data-testid="reference" ref={refs.setReference} onClick={() => setOpen(!open())} />
      <FloatingPortal container={props.container}>
        <Show when={open()}>
          <div ref={refs.setFloating} data-testid="floating" />
        </Show>
      </FloatingPortal>
    </>
  );
}

describe.skipIf(!isJSDOM)('FloatingPortal', () => {
  test('defaults to document.body', async () => {
    render(() => <App />);
    screen.getByTestId('reference').click();
    await settle();

    const parent = screen.getByTestId('floating').parentElement;
    expect(parent?.hasAttribute('data-base-ui-portal')).toBe(true);
    expect(parent?.parentElement).toBe(document.body);
  });

  test('allows custom containers', async () => {
    const customRoot = document.createElement('div');
    customRoot.id = 'custom-root';
    document.body.appendChild(customRoot);
    render(() => <App container={customRoot} />);
    screen.getByTestId('reference').click();
    await settle();

    const parent = screen.getByTestId('floating').parentElement;
    expect(parent?.hasAttribute('data-base-ui-portal')).toBe(true);
    expect(parent?.parentElement).toBe(customRoot);
    customRoot.remove();
  });

  test('allows refs as containers', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const ref = { current: el };
    render(() => <App container={ref} />);
    screen.getByTestId('reference').click();
    await settle();

    const parent = screen.getByTestId('floating').parentElement;
    expect(parent?.hasAttribute('data-base-ui-portal')).toBe(true);
    expect(parent?.parentElement).toBe(el);
    document.body.removeChild(el);
  });

  test('allows containers to be initially null', async () => {
    function RootApp() {
      const [container, setContainer] = createSignal<HTMLElement | null>(null);

      return (
        <>
          <div ref={setContainer} data-testid="root" />
          <App container={container()} />
        </>
      );
    }

    render(() => <RootApp />);
    screen.getByTestId('reference').click();
    await settle();

    const subRoot = screen.getByTestId('floating').parentElement;
    const root = screen.getByTestId('root');
    expect(root).toBe(subRoot?.parentElement);
  });

  test('reattaches the portal when the container changes', async () => {
    const customRoot = document.createElement('div');
    document.body.appendChild(customRoot);

    try {
      const [container, setContainer] =
        createSignal<UseFloatingPortalNodeProps['container']>(undefined);

      render(() => <App container={container()} />);

      screen.getByTestId('reference').click();
      await settle();

      expect(screen.getByTestId('floating').parentElement?.parentElement).toBe(document.body);

      setContainer(customRoot);
      await settle();

      expect(screen.getByTestId('floating').parentElement?.parentElement).toBe(customRoot);

      setContainer(undefined);
      await settle();

      const floatingInBodyAgain = screen.getByTestId('floating');
      expect(floatingInBodyAgain.parentElement?.parentElement).toBe(document.body);
      expect(customRoot.contains(floatingInBodyAgain)).toBe(false);
    } finally {
      customRoot.remove();
    }
  });

  test('forwards HTML props to the portal element', async () => {
    render(() => (
      <FloatingPortal data-testid="portal-element" className="closed">
        <div />
      </FloatingPortal>
    ));

    await settle();

    const portal = document.querySelector('[data-testid="portal-element"]') as HTMLElement | null;
    expect(portal).not.toBeNull();
    expect(portal).toHaveClass('closed');
    expect(portal).toHaveAttribute('data-base-ui-portal');
  });

  test('supports a custom portal id', async () => {
    render(() => (
      <FloatingPortal id="custom-portal" data-testid="portal-element">
        <div />
      </FloatingPortal>
    ));

    await settle();

    const portal = document.querySelector('[data-testid="portal-element"]');
    expect(portal).toHaveAttribute('id', 'custom-portal');
  });

  test('uses the rendered portal ID for the aria-owns relationship', async () => {
    function Test() {
      const { context, refs } = useFloating({ open: true });

      return (
        <FloatingPortal id="custom-portal">
          <FloatingFocusManager store={context.rootStore} modal={false}>
            <div ref={(el: HTMLElement) => refs.setFloating(el)} />
          </FloatingFocusManager>
        </FloatingPortal>
      );
    }

    render(() => <Test />);
    await settle();

    expect(document.querySelector('[aria-owns]')).toHaveAttribute('aria-owns', 'custom-portal');
  });

  test('FloatingPortalLite forwards HTML props to the portal element', async () => {
    render(() => (
      <FloatingPortalLite data-testid="lite-portal">
        <div data-testid="lite-child" />
      </FloatingPortalLite>
    ));

    await settle();

    const portal = document.querySelector('[data-testid="lite-portal"]');
    expect(portal).not.toBeNull();
    expect(screen.getByTestId('lite-child').parentElement).toBe(portal);
  });

  test('nested portals mount into the parent portal node', async () => {
    render(() => (
      <FloatingPortal data-testid="outer-portal">
        <div data-testid="outer-child" />
        <FloatingPortal data-testid="inner-portal">
          <div data-testid="inner-child" />
        </FloatingPortal>
      </FloatingPortal>
    ));

    await settle();
    // A second settle lets the nested portal resolve its parent container.
    await settle();

    const outer = document.querySelector('[data-testid="outer-portal"]');
    const inner = document.querySelector('[data-testid="inner-portal"]');
    expect(outer).not.toBeNull();
    expect(inner).not.toBeNull();
    expect(inner?.parentElement).toBe(outer);
    expect(screen.getByTestId('inner-child').parentElement).toBe(inner);
  });
});

describe.skipIf(!isJSDOM).each([
  { name: 'FloatingPortal', Portal: FloatingPortal },
  { name: 'FloatingPortalLite', Portal: FloatingPortalLite },
])('$name container resolution', ({ Portal }) => {
  test.each([{ ancestor: true }, { ancestor: false }])(
    'mounts directly inside a ref attached later in the render (ancestor=$ancestor)',
    async ({ ancestor }) => {
      const parents = new Set<ParentNode | null>();
      function Test(props: { ancestor: boolean }) {
        const container = createRef<HTMLDivElement>();
        const content = (
          <Portal
            container={container}
            ref={(node: HTMLDivElement) => {
              if (node) {
                parents.add(node.parentNode);
              }
            }}
          >
            <div data-testid="content" />
          </Portal>
        );
        return props.ancestor ? (
          <div ref={(el: HTMLDivElement) => (container.current = el)} data-testid="container">
            {content}
          </div>
        ) : (
          <>
            {content}
            <div ref={(el: HTMLDivElement) => (container.current = el)} data-testid="container" />
          </>
        );
      }

      render(() => <Test ancestor={ancestor} />);
      await settle();

      const container = screen.getByTestId('container');
      expect(container).toContainElement(screen.getByTestId('content'));
      // The portal must never mount in the fallback container, even temporarily. In Solid the ref
      // fires at element creation, before any insertion, so a `null` parent is expected; what must
      // never appear is the `document.body` fallback.
      expect(parents.has(document.body)).toBe(false);
      expect(screen.getByTestId('content').parentElement?.parentElement).toBe(container);
    },
  );
});

/**
 * Upstream canary. `FloatingPortal` and `FloatingPortalLite` read their children through
 * `children()` to work around a bug in Solid's own `Portal` (solid-js 2.0.4). `Portal` inserts its
 * children from its render effect's apply callback. When a child throws inside a memo there (a
 * `<Show>`, as every Base UI portal renders), the memo routes the error to the error boundary,
 * the apply callback completes, and `Portal` registers a cleanup that removes a start marker it
 * never inserted: unmounting throws `NotFoundError`. Reading the children through `children()`
 * makes them throw before `Portal`'s apply callback runs.
 *
 * This test reproduces the bug with `Portal` alone and asserts that it still happens. When a
 * Solid upgrade fixes it, this test fails with the message below. The throwing component is
 * declared inside the test on purpose: a module-level component gets the dev-only hot-reload
 * wrapper, which adds a memo of its own and would reproduce the bug without the `<Show>`.
 */
const SOLID_PORTAL_FIXED =
  "Solid's Portal no longer throws on unmount after a child threw under an error boundary, so " +
  'the workaround can go: in FloatingPortal.tsx and FloatingPortalLite.tsx, render ' +
  '`componentProps.children` directly instead of through `children()`, drop that sentence ' +
  'from PORTING.md rule 32, and delete this canary. The Popover.Portal and Tooltip.Popup ' +
  'error-boundary tests keep guarding the behavior.';

describe('upstream canary: Solid Portal cleanup after a throwing child', () => {
  test('Solid Portal still throws on unmount after a child threw under an error boundary', () => {
    function Thrower(): never {
      throw new Error('canary');
    }
    const { unmount } = render(() => (
      <Errored fallback={(error) => <p data-testid="caught">{(error() as Error).message}</p>}>
        <Portal>
          <Show when>
            <Thrower />
          </Show>
        </Portal>
      </Errored>
    ));
    expect(screen.getByTestId('caught')).toHaveTextContent('canary');

    expect(() => unmount(), SOLID_PORTAL_FIXED).toThrow(
      'The node to be removed is not a child of this node',
    );
  });
});
