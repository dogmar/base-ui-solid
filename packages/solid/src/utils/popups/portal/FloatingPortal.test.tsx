import { Checkbox } from '@base-ui/solid/checkbox';
import { describe, expect, test } from 'vitest';
import {
  onSettled,
  onCleanup,
  createRenderEffect,
  createSignal,
  Errored,
  flush,
  Show,
} from 'solid-js';
import { Portal } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createRenderer, isJSDOM } from '#test-utils';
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

describe.each([
  { name: 'FloatingPortal', Portal: FloatingPortal },
  { name: 'FloatingPortalLite', Portal: FloatingPortalLite },
])('$name container resolution', ({ Portal }) => {
  // Solid has no StrictMode effect replay. Both ancestor and sibling refs apply.
  test.each([
    { ancestor: true, strict: false },
    { ancestor: false, strict: false },
  ])(
    'mounts directly inside a ref attached later in the commit (ancestor=$ancestor, strict=$strict)',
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
          <div
            ref={(el: HTMLDivElement) => {
              container.current = el;
            }}
            data-testid="container"
          >
            {content}
          </div>
        ) : (
          <>
            {content}
            <div
              ref={(el: HTMLDivElement) => {
                container.current = el;
              }}
              data-testid="container"
            />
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
  const { render: renderPortal } = createRenderer();
  test('mounts inside an ancestor ref before the next paint', async () => {
    let show = () => {};

    function Content() {
      const container = createRef<HTMLDivElement>(null);
      return (
        <div
          ref={(element) => {
            container.current = element;
          }}
          data-testid="container"
        >
          <Portal container={container}>
            <div data-testid="content" />
          </Portal>
        </div>
      );
    }

    function Test() {
      const [visible, setVisible] = createSignal(false);
      show = () => setVisible(true);
      return (
        <Show when={visible()}>
          <Content />
        </Show>
      );
    }

    await renderPortal(() => <Test />);
    expect(screen.queryByTestId('container')).toBe(null);

    // Both callbacks run in one frame with a microtask checkpoint between them, so the second
    // one sees the DOM that the browser paints after the commit outside act().
    const mountedBeforePaint = await new Promise<boolean>((resolve) => {
      requestAnimationFrame(() => {
        show();
        flush();
      });
      requestAnimationFrame(() => {
        resolve(screen.getByTestId('container').contains(screen.queryByTestId('content')));
      });
    });

    expect(mountedBeforePaint).toBe(true);
  });

  // These cases depend on React.ViewTransition and React.Activity coordinating a hidden subtree.
  test.todo('$name without canceling a view transition');
  test.todo('does not cancel a view transition that reveals a hidden pending portal');

  test.skipIf(isJSDOM)(
    'keeps content connected when an indicator exit removes the container in the same checkpoint',
    async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      const content = createRef<HTMLDivElement>();
      let showPortal = () => {};

      function Test() {
        const [target, setTarget] = createSignal<HTMLSpanElement | undefined>(undefined, {
          ownedWrite: true,
        });
        const [visible, setVisible] = createSignal(false);
        function Container() {
          let node: HTMLSpanElement;
          onCleanup(() => setTarget((current) => (current === node ? undefined : current)));
          return (
            <span
              ref={(element) => {
                node = element;
                setTarget(element);
              }}
            />
          );
        }
        showPortal = () => setVisible(true);
        return (
          <>
            <style>{`
              @keyframes indicator-exit { from { opacity: 1; } to { opacity: 0; } }
              .indicator[data-ending-style] { animation: indicator-exit 100ms paused; }
            `}</style>
            {visible() && (
              <Portal container={target()}>
                <div
                  ref={(element) => {
                    content.current = element;
                  }}
                />
              </Portal>
            )}
            <Checkbox.Root defaultChecked>
              <Checkbox.Indicator class="indicator" data-testid="indicator">
                {visible() && <Container />}
              </Checkbox.Indicator>
            </Checkbox.Root>
          </>
        );
      }

      const { user } = await renderPortal(() => <Test />);
      await user.click(screen.getByRole('checkbox'));
      // Wait until the indicator has registered its own completion handler.
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });

      const indicator = screen.getByTestId('indicator');
      expect(indicator).toHaveAttribute('data-ending-style');
      const [animation] = indicator.getAnimations();

      // Mirror the indicator's completion chain, so this runs right after it queues its unmount.
      const portalShown = Promise.all([animation.finished.then(() => {})]).then(() => {
        showPortal();
        flush();
      });
      animation.finish();
      await portalShown;
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });

      expect(screen.queryByTestId('indicator')).toBe(null);
      expect(content.current?.isConnected).toBe(true);
    },
  );

  test('mounts children once in a connected container when a later update replaces its ref', async () => {
    const mounts: boolean[] = [];

    function Child() {
      const node = createRef<HTMLDivElement>(null);
      onSettled(() => {
        mounts.push(node.current?.isConnected ?? false);
      });
      return (
        <div
          ref={(element) => {
            node.current = element;
          }}
          data-testid="content"
        />
      );
    }

    function Test() {
      const container = createRef<HTMLDivElement>(null);
      const [step, setStep] = createSignal(0, { ownedWrite: true });

      createRenderEffect(step, (current) => {
        if (current < 2) {
          setStep(current + 1);
        }
      });

      const containerId = () => (step() < 2 ? 'first' : 'second');
      return (
        <>
          <Portal container={container} data-testid="portal">
            <Child />
          </Portal>
          <Show when={containerId()} keyed>
            {(id) => (
              <div
                ref={(element) => {
                  container.current = element;
                }}
                data-testid={id}
              />
            )}
          </Show>
        </>
      );
    }

    await renderPortal(() => <Test />);

    expect(screen.getByTestId('portal').parentElement).toBe(screen.getByTestId('second'));
    expect(mounts).toEqual([true]);
  });

  test('mounts deeply nested portals inside their ancestor refs', async () => {
    function Nested(props: { remaining: number }) {
      const container = createRef<HTMLDivElement>(null);
      return (
        <div
          ref={(element) => {
            container.current = element;
          }}
          data-testid="nested-container"
        >
          <Portal container={container} data-testid="nested-portal">
            {props.remaining > 1 ? (
              <Nested remaining={props.remaining - 1} />
            ) : (
              <div data-testid="leaf" />
            )}
          </Portal>
        </div>
      );
    }

    await renderPortal(() => <Nested remaining={18} />);

    expect(screen.getByTestId('leaf')).toBeInTheDocument();
    expect(screen.getAllByTestId('nested-portal').map((node) => node.parentElement)).toEqual(
      screen.getAllByTestId('nested-container'),
    );
  });

  // React.Profiler counts commits per root. Solid schedules fine-grained computations.
  test.todo('batches sibling portals without adding commits for each container ref');

  test.each([{ nested: false }, { nested: true }])(
    'uses the fallback container when a ref stays empty (nested=$nested)',
    async ({ nested }) => {
      const container = createRef<HTMLDivElement>();
      const content = () => (
        <Portal container={container} data-testid="portal">
          <div data-testid="content" />
        </Portal>
      );

      await renderPortal(() =>
        nested ? <FloatingPortal data-testid="parent">{content()}</FloatingPortal> : content(),
      );

      const fallback = nested ? screen.getByTestId('parent') : document.body;
      expect(screen.getByTestId('portal').parentElement).toBe(fallback);
      expect(fallback).toContainElement(screen.getByTestId('content'));
    },
  );

  test.each([{ clear: false }, { clear: true }])(
    'cancels a queued container check when the container prop changes (clear=$clear)',
    async ({ clear }) => {
      function Test() {
        const firstContainer = createRef<HTMLDivElement>(null);
        const secondContainer = createRef<HTMLDivElement>(null);
        const [step, setStep] = createSignal(0, { ownedWrite: true });

        createRenderEffect(step, (current) => {
          if (current < 2) {
            setStep(current + 1);
          }
        });

        const nextContainer = () => (clear ? null : secondContainer.current);
        return (
          <>
            <Portal container={step() < 2 ? firstContainer : nextContainer()} data-testid="portal">
              <div data-testid="content" />
            </Portal>
            <div
              ref={(element) => {
                firstContainer.current = element;
              }}
              data-testid="first"
            />
            <div
              ref={(element) => {
                secondContainer.current = element;
              }}
              data-testid="second"
            />
          </>
        );
      }

      await renderPortal(() => <Test />);

      expect(screen.getByTestId('first')).toBeEmptyDOMElement();
      expect(screen.queryByTestId('portal')?.parentElement ?? null).toBe(
        clear ? null : screen.getByTestId('second'),
      );
    },
  );
});

describe('tab order of non-modal portal content', () => {
  function Test() {
    const { context, refs } = useFloating({ open: true });

    return (
      <>
        <button data-testid="outside" />
        <FloatingPortal>
          <button data-testid="inside" />
          <FloatingFocusManager store={context.rootStore} modal={false} closeOnFocusOut={false}>
            <div ref={refs.setFloating} />
          </FloatingFocusManager>
        </FloatingPortal>
      </>
    );
  }

  test('restores the tab order when focus returns without a related target', async () => {
    render(() => <Test />);
    await settle();

    const inside = screen.getByTestId('inside');
    fireEvent.blur(inside, { relatedTarget: screen.getByTestId('outside') });
    expect(inside).toHaveAttribute('tabindex', '-1');

    // As when a popup in a sibling portal returns focus after its focused element was removed.
    fireEvent.focus(inside, { relatedTarget: null });

    expect(inside).not.toHaveAttribute('tabindex');
    expect(inside).not.toHaveAttribute('data-tabindex');
  });

  test('keeps the tab order when focus leaves without a related target', async () => {
    render(() => <Test />);
    await settle();

    const inside = screen.getByTestId('inside');
    fireEvent.blur(inside, { relatedTarget: null });

    expect(inside).not.toHaveAttribute('tabindex');
  });
});

/**
 * Upstream canary for #19. The floating portals resolve their children with `children()` to work around
 * a bug in Solid's own `Portal` (solid-js 2.0.4). `Portal` inserts its children from its render
 * effect's apply callback. When a child throws inside a memo there (a `<Show>`, as every Base UI
 * portal renders), the error boundary catches it, the apply callback completes, and `Portal`
 * registers a cleanup that removes a start marker it never inserted: unmounting throws
 * `NotFoundError`.
 *
 * This test reproduces the bug with `Portal` alone and asserts that it still happens, so it fails
 * once a Solid upgrade fixes it. The throwing component is declared inside the test on purpose: a
 * module-level component gets the dev-only hot-reload wrapper, which adds a memo of its own and
 * would reproduce the bug without the `<Show>`.
 */
const SOLID_PORTAL_FIXED =
  "Solid's Portal no longer throws on unmount after a child threw under an error boundary, so " +
  'the workaround can go: in FloatingPortal.tsx and FloatingPortalLite.tsx, render ' +
  '`componentProps.children` directly instead of through `children()`, drop that sentence from ' +
  'PORTING.md rule 31, and delete this canary. The portal conformance tests keep guarding the ' +
  'behavior.';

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
