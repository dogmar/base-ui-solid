import { createRenderer, renderWithProps, captureRenderError } from '#test-utils';
import {
  omit,
  lazy,
  Loading,
  createMemo,
  createSignal,
  flush,
  onCleanup,
  createContext,
  useContext,
} from 'solid-js';
import type { JSX } from '@solidjs/web';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { vi, describe, it, expect } from 'vitest';
import { createRef, useMergedRefs } from '../solid-utils/refs';
import { EMPTY_OBJECT } from '../base-utils/empty';
import type { RefInput } from '../solid-utils/refs';
import type { UseRenderElementComponentProps } from './useRenderElement';
import type { ComponentRenderFn, HTMLProps } from './types';
import { Separator } from '../separator';
import { Switch } from '../switch';
import { Popover } from '../popover';
import { Toolbar } from '../toolbar';
import { useRender } from '../use-render';
import { useRenderElement } from './useRenderElement';

describe('useRenderElement children', () => {
  it('resolves forwarded children inside each mounted render target', () => {
    const [visible, setVisible] = createSignal(true);
    const [label, setLabel] = createSignal('first');
    render(() => (
      <Separator render={(props) => <section>{visible() && <div>{props.children}</div>}</section>}>
        <span data-testid="child">{label()}</span>
      </Separator>
    ));
    const first = screen.getByTestId('child');
    expect(first).toHaveTextContent('first');
    setLabel('second');
    flush();
    expect(screen.queryByTestId('child')).toBe(first);
    expect(first).toHaveTextContent('second');
    setVisible(false);
    flush();
    expect(screen.queryByTestId('child')).toBe(null);
    setVisible(true);
    flush();
    setLabel('third');
    flush();
    expect(screen.getByTestId('child')).not.toBe(first);
    expect(screen.getByTestId('child')).toHaveTextContent('third');
  });

  it('disposes captured children when their custom render target unmounts', () => {
    const [visible, setVisible] = createSignal(true);
    const cleanup = vi.fn();
    const [detail, setDetail] = createSignal(false);
    const TargetContext = createContext('outside');
    function Forward(props: { children?: JSX.Element }) {
      return (
        <TargetContext value="inside">
          <div>{props.children}</div>
        </TargetContext>
      );
    }
    function Child() {
      const context = useContext(TargetContext);
      void onCleanup(cleanup);
      return <button type="button">{context}</button>;
    }
    render(() => (
      <Separator
        render={(props) => {
          const children = props.children;
          return <section>{visible() && <Forward>{children}</Forward>}</section>;
        }}
      >
        {detail() && <span>Detail</span>}
        <Child />
      </Separator>
    ));
    const original = screen.getByRole('button');
    expect(original).toHaveTextContent('inside');
    original.focus();
    expect(original).toHaveFocus();
    expect(screen.queryByText('Detail')).toBe(null);
    setDetail(true);
    flush();
    expect(screen.getByText('Detail')).toBeVisible();
    expect(original).toHaveFocus();
    expect(cleanup).not.toHaveBeenCalled();
    setVisible(false);
    flush();
    expect(screen.queryByRole('button')).toBe(null);
    expect(cleanup).toHaveBeenCalledTimes(1);
    setVisible(true);
    flush();
    expect(screen.getByRole('button')).not.toBe(original);
  });

  it('preserves a focused sibling when a custom render target updates a child', () => {
    const [visible, setVisible] = createSignal(false);
    function Action() {
      return <button type="button">Action</button>;
    }
    render(() => (
      <Separator render={(props) => <section>{props.children}</section>}>
        {visible() && <span>Detail</span>}
        <Action />
      </Separator>
    ));
    const action = screen.getByRole('button', { name: 'Action' });
    action.focus();
    expect(action).toHaveFocus();
    expect(screen.queryByText('Detail')).toBe(null);

    setVisible(true);
    flush();
    expect(screen.getByText('Detail')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Action' })).toBe(action);
    expect(action).toHaveFocus();
  });

  it('updates a bare reactive text child', () => {
    const [label, setLabel] = createSignal('first');
    const { container } = render(() => <Separator>{label()}</Separator>);
    const separator = container.firstElementChild as HTMLElement;
    expect(separator.textContent).toBe('first');

    setLabel('second');
    flush();
    expect(separator.textContent).toBe('second');
  });

  it('switches a bare conditional child', () => {
    const [on, setOn] = createSignal(true);
    const { container } = render(() => (
      <Separator>{on() ? <b data-testid="on">on</b> : <i data-testid="off">off</i>}</Separator>
    ));
    const separator = container.firstElementChild as HTMLElement;
    expect(separator.querySelector('[data-testid="on"]')).not.toBe(null);

    setOn(false);
    flush();
    expect(separator.querySelector('[data-testid="on"]')).toBe(null);
    expect(separator.querySelector('[data-testid="off"]')).not.toBe(null);
  });

  it('updates reactive text in a mixed child list', () => {
    const [count, setCount] = createSignal(1);
    const { container } = render(() => (
      <Separator>
        Count: {count()}
        <span data-testid="static">static</span>
      </Separator>
    ));
    const separator = container.firstElementChild as HTMLElement;
    const staticChild = separator.querySelector('[data-testid="static"]');
    expect(separator.textContent).toBe('Count: 1static');

    setCount(2);
    flush();
    expect(separator.textContent).toBe('Count: 2static');
    expect(separator.querySelector('[data-testid="static"]')).toBe(staticChild);
  });

  it('does not re-create an element child when an unrelated prop changes', () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal');
    const [label, setLabel] = createSignal('a');
    const { container } = render(() => (
      <Separator orientation={orientation()}>
        <span data-testid="child">{label()}</span>
      </Separator>
    ));
    const separator = container.firstElementChild as HTMLElement;
    const child = separator.querySelector('[data-testid="child"]');
    expect(child).not.toBe(null);

    setOrientation('vertical');
    flush();
    expect(separator).toHaveAttribute('data-orientation', 'vertical');
    expect(separator.querySelector('[data-testid="child"]')).toBe(child);

    setLabel('b');
    flush();
    expect(separator.querySelector('[data-testid="child"]')).toBe(child);
    expect(child?.textContent).toBe('b');
  });

  it('creates children once when its props derive from a write made during setup', () => {
    const onSetup = vi.fn();
    const onDispose = vi.fn();
    function Child() {
      onSetup();
      onCleanup(onDispose);
      return null;
    }
    function Part(props: { children?: JSX.Element }) {
      const [value, setValue] = createSignal('initial', { ownedWrite: true });
      const derived = createMemo(() => value());
      // Lands outside a flush, as a popup root's store write during setup does.
      setValue('set during setup');
      return useRenderElement(
        'div',
        {},
        {
          // Attaching a ref reads the resolved props inside the element memo.
          ref: () => {},
          props: [
            {
              get 'data-value'() {
                return derived();
              },
            },
            {
              get children() {
                return props.children;
              },
            },
          ],
        },
      );
    }

    const { container } = render(() => (
      <Part>
        <Child />
      </Part>
    ));

    expect(container.firstElementChild).toHaveAttribute('data-value', 'set during setup');
    expect(onSetup).toHaveBeenCalledTimes(1);
    expect(onDispose).not.toHaveBeenCalled();
  });
});

describe('useRenderElement conformance', () => {
  // The engine creates the element once and updates it in place: state and prop changes never
  // re-run the `render` function, re-create the children or replace the rendered node.

  it('calls a render function once across state and prop changes', () => {
    const renderSpy = vi.fn((props: any) => <button {...props} />);
    const [checked, setChecked] = createSignal(false);
    const [className, setClassName] = createSignal('a');
    render(() => (
      <Switch.Root nativeButton checked={checked()} className={className()} render={renderSpy} />
    ));
    const button = screen.getByRole('switch');

    setChecked(true);
    flush();
    setClassName('b');
    flush();
    fireEvent.click(button);
    flush();

    expect(renderSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch')).toBe(button);
    expect(button).toHaveAttribute('data-checked', '');
    expect(button).toHaveClass('b');
  });

  it('creates children once and keeps node identity across state and prop changes', () => {
    const createChild = vi.fn(() => <span data-testid="thumb-child" />);
    function Child() {
      return createChild();
    }
    const [checked, setChecked] = createSignal(false);
    const [title, setTitle] = createSignal('first');
    render(() => (
      <Switch.Root checked={checked()} title={title()}>
        <Child />
      </Switch.Root>
    ));
    const root = screen.getByRole('switch');
    const child = screen.getByTestId('thumb-child');

    setTitle('second');
    flush();
    expect(root).toHaveAttribute('title', 'second');
    setChecked(true);
    flush();
    expect(root).toHaveAttribute('data-checked', '');

    expect(createChild).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch')).toBe(root);
    expect(screen.getByTestId('thumb-child')).toBe(child);
  });

  it('does not re-run a render function that reads state outside a reactive position', () => {
    // A render function runs once, like a component body: a top-level read is a one-time read.
    // Branching on state belongs in reactive positions (`<Show>`, JSX expressions).
    const readCount = vi.fn();
    const [checked, setChecked] = createSignal(false);
    render(() => (
      <Switch.Root
        nativeButton
        checked={checked()}
        render={(props, state) => {
          readCount(state.checked);
          return <button {...props} data-reactive={state.checked ? 'on' : 'off'} />;
        }}
      />
    ));
    const button = screen.getByRole('switch');

    setChecked(true);
    flush();

    expect(readCount).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch')).toBe(button);
    expect(button).toHaveAttribute('data-reactive', 'on');
  });

  it('keeps a popover trigger and its render function stable while the popup opens and closes', () => {
    const renderSpy = vi.fn((props: any) => <button {...props}>Open</button>);
    render(() => (
      <Popover.Root>
        <Popover.Trigger render={renderSpy} />
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Popup</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    const trigger = screen.getByRole('button', { name: 'Open' });

    fireEvent.click(trigger);
    flush();
    expect(trigger).toHaveAttribute('data-popup-open');
    fireEvent.click(trigger);
    flush();
    expect(trigger).not.toHaveAttribute('data-popup-open');

    expect(renderSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Open' })).toBe(trigger);
  });
});

describe('render prop tiers', () => {
  it('tier 1: renders a tag string with every attribute, handler and ref applied', () => {
    const onClick = vi.fn();
    let ref: HTMLElement | null = null;
    render(() => (
      <Toolbar.Root>
        <Toolbar.Button
          render="a"
          href="#docs"
          onClick={onClick}
          ref={(el: HTMLElement | null) => {
            ref = el;
          }}
        >
          Docs
        </Toolbar.Button>
      </Toolbar.Root>
    ));
    const link = screen.getByText('Docs');

    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '#docs');
    expect(link).toHaveAttribute('data-orientation', 'horizontal');
    // `type="button"` is a default for the button element, not the rendered tag.
    expect(link).not.toHaveAttribute('type');
    expect(link).not.toHaveAttribute('disabled');
    expect(ref).toBe(link);

    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('tier 1: infers `nativeButton` from the tag', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(() => (
        <Popover.Root>
          <Popover.Trigger render="span">Open</Popover.Trigger>
        </Popover.Root>
      ));
      flush();
      const trigger = screen.getByText('Open');

      expect(trigger.tagName).toBe('SPAN');
      // A non-native trigger gets button semantics from attributes instead.
      expect(trigger).toHaveAttribute('role', 'button');
      expect(trigger).toHaveAttribute('tabindex', '0');
      expect([...errorSpy.mock.calls, ...warnSpy.mock.calls].flat().join('\n')).not.toContain(
        'nativeButton',
      );
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('tier 2: accepts a component reference, which can read the state', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function FancyRoot(props: HTMLProps<HTMLElement>, state: Switch.Root.State) {
      return <span {...props} data-flair={state.checked ? 'on' : 'off'} />;
    }
    try {
      render(() => <Switch.Root defaultChecked render={FancyRoot} />);
      const root = screen.getByRole('switch');

      expect(root.tagName).toBe('SPAN');
      expect(root).toHaveAttribute('data-checked', '');
      expect(root).toHaveAttribute('data-flair', 'on');
      // Component references are a supported form, not a mistake to warn about.
      expect(warnSpy.mock.calls.flat().join('\n')).not.toContain('starts with an uppercase letter');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('tier 3: a render function keeps full control of the markup', () => {
    render(() => (
      <Switch.Root
        nativeButton
        render={(props) => (
          <span data-testid="shell">
            <button {...props} />
          </span>
        )}
      />
    ));

    expect(screen.getByTestId('shell').firstElementChild).toBe(screen.getByRole('switch'));
  });
});

describe('useRenderElement inputs', () => {
  it('keeps `props` and `stateAttributesMapping` passed through getters live', () => {
    const [label, setLabel] = createSignal('one');
    const [renamed, setRenamed] = createSignal(false);
    function Part() {
      const state = { open: true };
      return useRender({
        state,
        get props() {
          return { 'aria-label': label() };
        },
        get stateAttributesMapping() {
          return renamed() ? { open: () => ({ 'data-x': '' }) } : undefined;
        },
      });
    }
    const { container } = render(() => <Part />);
    const element = container.firstElementChild as HTMLElement;
    expect(element).toHaveAttribute('aria-label', 'one');
    expect(element).toHaveAttribute('data-open', '');

    setLabel('two');
    setRenamed(true);
    flush();

    expect(element).toHaveAttribute('aria-label', 'two');
    expect(element).toHaveAttribute('data-x', '');
    expect(element).not.toHaveAttribute('data-open');
  });

  it('resolves `className(state)` once per state change', () => {
    const className = vi.fn((state: Switch.Root.State) => (state.checked ? 'on' : 'off'));
    const [checked, setChecked] = createSignal(false);
    render(() => <Switch.Root checked={checked()} className={className} />);
    expect(className).toHaveBeenCalledTimes(1);

    setChecked(true);
    flush();

    expect(screen.getByRole('switch')).toHaveClass('on');
    expect(className).toHaveBeenCalledTimes(2);
  });

  it('calls handlers from a function entry with the element as `this`', () => {
    // A function entry's output is used unwrapped, so its handlers see the element as `this`,
    // as they did when the merged object was spread directly.
    const receiver = vi.fn();
    function Part() {
      return useRenderElement(
        'button',
        {},
        {
          props: [
            () => ({
              onClick(this: unknown) {
                receiver(this);
              },
            }),
          ],
        },
      );
    }
    const { container } = render(() => <Part />);
    const button = container.firstElementChild as HTMLElement;
    fireEvent.click(button);

    expect(receiver).toHaveBeenCalledExactlyOnceWith(button);
  });

  it('does not run function entries while disabled', () => {
    const entry = vi.fn((props: HTMLProps) => props);
    function Part() {
      return useRender({ enabled: false, props: { title: 't' } });
    }
    function EntryPart() {
      return useRenderElement('div', {}, { enabled: false, props: [{ title: 't' }, entry] });
    }
    render(() => (
      <>
        <Part />
        <EntryPart />
      </>
    ));

    expect(entry).not.toHaveBeenCalled();
  });
});

describe('invalid render values', () => {
  it('throws a descriptive error for an element passed to `render`', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await captureRenderError(() => <Separator render={(<hr />) as any} />)).toThrow(
        'Base UI: The `render` prop was provided an invalid value.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('useRenderElement', () => {
  const { render: renderUpstream } = createRenderer();
  type State = { active?: boolean | undefined };
  type Props = UseRenderElementComponentProps<State> &
    Pick<HTMLProps<HTMLDivElement>, 'children'> &
    State;
  function TestComponent(props: Props) {
    return useRenderElement('div', props, {
      state: {
        get active() {
          return props.active;
        },
      },
      props: [
        omit(props, 'ref', 'render', 'className', 'class', 'style', 'active'),
        { class: 'test-component', style: { padding: '10px' } },
      ],
    });
  }
  function DirectPropsTestComponent(props: HTMLProps) {
    return useRenderElement('div', {}, { props });
  }
  function ArrayPropsTestComponent(props: HTMLProps) {
    return useRenderElement('div', {}, { props: [props, { class: 'test-component' }] });
  }
  function DisabledPropsTestComponent(props: { propsGetter: () => HTMLProps }) {
    return useRenderElement('div', {}, { enabled: false, props: [props.propsGetter] });
  }
  function RerenderTestComponent(props: {
    enabled?: boolean;
    refs: RefInput<HTMLDivElement>;
    onClick: () => void;
  }) {
    return useRenderElement(
      'div',
      {},
      {
        enabled: () => props.enabled !== false,
        get ref() {
          return props.refs;
        },
        props: {
          id: 'rerender-target',
          get onClick() {
            return props.onClick;
          },
        },
      },
    );
  }

  it('accepts className as function', async () => {
    const { container } = await renderUpstream(() => (
      <TestComponent
        active
        className={(state) => (state.active ? 'active-class' : 'inactive-class')}
      />
    ));

    const element = container.firstElementChild;

    expect(element).toHaveAttribute('class', 'active-class test-component');
  });

  it('accepts className as function that returns undefined', async () => {
    const { container } = await renderUpstream(() => (
      <TestComponent className={(state) => (state.active ? 'active-class' : undefined)} />
    ));

    const element = container.firstElementChild;

    expect(element).toHaveAttribute('class', 'test-component');
  });

  it('accepts style as function', async () => {
    const { container } = await renderUpstream(() => (
      <TestComponent
        active
        style={(state) => ({ color: state.active ? 'rgb(255,0,0)' : 'rgb(0,255,0)' })}
      />
    ));

    const element = container.firstElementChild;

    expect(element?.getAttribute('style')).toBe('padding: 10px; color: rgb(255, 0, 0);');
  });

  it('accepts style as function that returns undefined', async () => {
    const { container } = await renderUpstream(() => (
      <TestComponent style={(state) => (state.active ? { color: 'rgb(255,0,0)' } : undefined)} />
    ));

    const element = container.firstElementChild;

    expect(element?.getAttribute('style')).toBe('padding: 10px;');
  });

  it('updates a style property that the style object reads through a getter', async () => {
    function StyleComponent(props: UseRenderElementComponentProps<{}>) {
      return useRenderElement('div', props, { props: { id: 'styled' } });
    }
    const [color, setColor] = createSignal('rgb(255, 0, 0)');

    const { container } = await renderUpstream(() => (
      <StyleComponent
        style={{
          get color() {
            return color();
          },
        }}
      />
    ));
    const element = container.firstElementChild as HTMLElement;
    expect(element.style.color).toBe('rgb(255, 0, 0)');

    setColor('rgb(0, 0, 255)');
    flush();

    expect(element.style.color).toBe('rgb(0, 0, 255)');
  });

  it('makes single prop objects preventable', async () => {
    const handleMouseDown = vi.fn((event) => {
      event.preventBaseUIHandler();
    });

    const { container } = await renderUpstream(() => (
      <DirectPropsTestComponent onMouseDown={handleMouseDown} />
    ));

    const element = container.firstElementChild as HTMLDivElement;

    expect(() =>
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })),
    ).not.toThrow();
    expect(handleMouseDown).toHaveBeenCalledTimes(1);
  });

  it('makes multi-prop arrays preventable when the event handler is first', async () => {
    const handleMouseDown = vi.fn((event) => {
      event.preventBaseUIHandler();
    });

    const { container } = await renderUpstream(() => (
      <ArrayPropsTestComponent onMouseDown={handleMouseDown} />
    ));

    const element = container.firstElementChild as HTMLDivElement;

    expect(() =>
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })),
    ).not.toThrow();
    expect(handleMouseDown).toHaveBeenCalledTimes(1);
  });

  it('makes obscure single-prop events preventable', async () => {
    const handleContextMenu = vi.fn((event) => {
      event.preventBaseUIHandler();
    });

    const { container } = await renderUpstream(() => (
      <DirectPropsTestComponent onContextMenu={handleContextMenu} />
    ));

    const element = container.firstElementChild as HTMLDivElement;

    expect(() =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
    ).not.toThrow();
    expect(handleContextMenu).toHaveBeenCalledTimes(1);
  });

  it('makes obscure multi-prop array events preventable when the event handler is first', async () => {
    const handleContextMenu = vi.fn((event) => {
      event.preventBaseUIHandler();
    });

    const { container } = await renderUpstream(() => (
      <ArrayPropsTestComponent onContextMenu={handleContextMenu} />
    ));

    const element = container.firstElementChild as HTMLDivElement;

    expect(() =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
    ).not.toThrow();
    expect(handleContextMenu).toHaveBeenCalledTimes(1);
  });

  it('does not resolve props when disabled', async () => {
    const propsGetter = vi.fn(() => ({
      onMouseDown() {},
    }));

    const { container } = await renderUpstream(() => (
      <DisabledPropsTestComponent propsGetter={propsGetter} />
    ));

    expect(container.firstElementChild).toBeNull();
    expect(propsGetter).not.toHaveBeenCalled();
  });

  it('handles enabled toggles across rerenders', async () => {
    const ref = createRef<HTMLDivElement>();
    const handleClick = vi.fn();
    const { setProps } = await renderWithProps(renderUpstream, RerenderTestComponent, {
      enabled: false,
      refs: ref,
      onClick: handleClick,
    });

    expect(document.getElementById('rerender-target')).toBeNull();
    expect(ref.current).toBeNull();

    await setProps({ enabled: true, refs: ref, onClick: handleClick });

    const element = document.getElementById('rerender-target') as HTMLDivElement;

    expect(element).not.toBeNull();
    expect(ref.current).toBe(element);

    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handleClick).toHaveBeenCalledTimes(1);

    await setProps({ enabled: false, refs: ref, onClick: handleClick });

    expect(document.getElementById('rerender-target')).toBeNull();
    expect(ref.current).toBeNull();
  });

  // Solid binds refs at element creation. The host lifetime and live event
  // handlers are exercised in the enabled-toggle and render-form suites.
  it.todo('updates merged refs and event handlers when ref shape changes across rerenders');

  describe('prop: render', () => {
    it('accepts render as a function that receives props and state', async () => {
      const renderCalls: Array<[HTMLProps, { active?: boolean }]> = [];
      const renderFn: ComponentRenderFn<HTMLProps, { active?: boolean }> = (props, state) => {
        renderCalls.push([props, state]);
        return <span {...props} data-active={String(state.active)} />;
      };

      const { container } = await renderUpstream(() => (
        <TestComponent active render={renderFn} data-testid="custom" />
      ));

      const element = container.firstElementChild;

      expect(renderCalls.length).toBeGreaterThan(0);
      const [firstCallProps, firstCallState] = renderCalls[0];
      expect(firstCallProps).toMatchObject({
        class: 'test-component',
        'data-testid': 'custom',
      });
      expect(firstCallProps.style).toEqual({ padding: '10px' });
      expect(firstCallState).toEqual({ active: true });
      expect(element?.tagName).toBe('SPAN');
      expect(element).toHaveAttribute('data-testid', 'custom');
      expect(element).toHaveAttribute('data-active', 'true');
    });

    // Component references are a supported Solid render form.
    it.todo('warns when render is passed a function with an uppercase name');
    it.todo('warns when render is passed a function with an uppercase acronym prefix');

    it('does not warn when render is passed a lowercase callback', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {});

      const renderFn = (props: HTMLProps) => <span {...props} />;

      await renderUpstream(() => <TestComponent render={renderFn} />);

      expect(warnSpy.mock.calls.length).toBe(0);
      warnSpy.mockRestore();
    });

    it('does not warn when render is passed a screaming snake case callback', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {});

      const renderFn = (props: HTMLProps) => <span {...props} />;
      Object.defineProperty(renderFn, 'name', {
        value: 'DEFAULT_RENDER',
      });

      await renderUpstream(() => <TestComponent render={renderFn} />);

      expect(warnSpy.mock.calls.length).toBe(0);
      warnSpy.mockRestore();
    });

    it('does not warn when render is passed a callback with an inferred useCallback name', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {});

      const renderFn = (props: HTMLProps) => <span {...props} />;
      Object.defineProperty(renderFn, 'name', {
        value: 'DropdownMenuExample.useCallback[renderSearchInput]',
      });

      await renderUpstream(() => <TestComponent render={renderFn} />);

      expect(warnSpy.mock.calls.length).toBe(0);
      warnSpy.mockRestore();
    });

    it('does not warn when render is passed as a React element', async () => {
      // Solid accepts the component directly.
      const warnSpy = vi.spyOn(console, 'warn');
      function CustomElement(props: HTMLProps) {
        return <span {...props} />;
      }
      await renderUpstream(() => <TestComponent render={CustomElement} />);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('accepts render as a React element and clones it with merged props', async () => {
      const { container } = await renderUpstream(() => (
        <TestComponent active render="span" data-active="true" data-testid="custom" />
      ));
      const element = container.firstElementChild;
      expect(element?.tagName).toBe('SPAN');
      expect(element).toHaveAttribute('data-testid', 'custom');
      expect(element).toHaveAttribute('data-active', 'true');
    });

    it('forwards ref to render element', async () => {
      const ref = createRef<HTMLDivElement>();
      const { container } = await renderUpstream(() => <TestComponent ref={ref} render="div" />);
      expect(ref.current).toBe(container.firstElementChild);
    });

    it('merges className from render element and component props', async () => {
      const { container } = await renderUpstream(() => (
        <TestComponent active className="component-class" render="div" class="render-class" />
      ));

      const element = container.firstElementChild;

      expect(element?.className).toContain('component-class');
      expect(element?.className).toContain('render-class');
      expect(element?.className).toContain('test-component');
    });

    it('merges className function with render element', async () => {
      const { container } = await renderUpstream(() => (
        <TestComponent
          active
          className={(state) => (state.active ? 'active-class' : '')}
          render="div"
          class="render-class"
        />
      ));

      const element = container.firstElementChild;

      expect(element?.className).toContain('active-class');
      expect(element?.className).toContain('render-class');
      expect(element?.className).toContain('test-component');
    });

    it('merges style from render element and component props', async () => {
      const { container } = await renderUpstream(() => (
        <TestComponent
          active
          render="div"
          style={{ color: 'rgb(255, 0, 0)', 'font-size': '16px' }}
        />
      ));

      const element = container.firstElementChild as HTMLElement;
      expect(element.style.padding).toBe('10px');
      expect(element.style.color).toBe('rgb(255, 0, 0)');
      expect(element.style.fontSize).toBe('16px');
    });

    it('merges style function with render element', async () => {
      const { container } = await renderUpstream(() => (
        <TestComponent
          active
          render="div"
          style={(state) => ({
            color: state.active ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 0)',
            'font-size': '16px',
          })}
        />
      ));

      const element = container.firstElementChild as HTMLElement;
      expect(element.style.padding).toBe('10px');
      expect(element.style.color).toBe('rgb(255, 0, 0)');
      expect(element.style.fontSize).toBe('16px');
    });

    it('handles lazy elements', async () => {
      const LazyComponent = lazy(async () => ({
        default: (props: HTMLProps) => <div {...props} data-lazy="true" />,
      }));
      const { container } = await renderUpstream(() => (
        <Loading fallback={<div>Loading…</div>}>
          <TestComponent active render={LazyComponent} data-testid="lazy" />
        </Loading>
      ));
      await waitFor(() => expect(container.firstElementChild).toHaveAttribute('data-lazy', 'true'));
      expect(container.firstElementChild).toHaveAttribute('data-testid', 'lazy');
      expect(container.firstElementChild).toHaveClass('test-component');
    });

    // Flight wrappers are React server component wire values. Solid lazy
    // components are covered by the ordinary lazy render test above.
    describe('lazy-wrapped render element (Flight shape)', () => {
      it.todo('merges props with the same precedence as a plain render element');
      it.todo('attaches the render element ref');
      it.todo('does not unwrap a pending element when disabled');
      it.todo('reports a wrapper that unwraps to %s as an invalid render element');
    });

    it('throws error for invalid render element in development', async () => {
      expect(await captureRenderError(() => <TestComponent render={42 as never} />)).toThrow(
        'The `render` prop was provided an invalid value',
      );
    });
    it('handles render element with existing ref', async () => {
      const renderRef = createRef<HTMLDivElement>();
      const componentRef = createRef<HTMLDivElement>();
      await renderUpstream(() => (
        <TestComponent render="div" ref={useMergedRefs(componentRef, renderRef)} />
      ));
      expect(renderRef.current).toBeInstanceOf(HTMLDivElement);
      expect(componentRef.current).toBe(renderRef.current);
    });
  });

  describe('EMPTY_OBJECT mutation safety', () => {
    function MinimalComponent(props: UseRenderElementComponentProps<Record<string, never>>) {
      return useRenderElement('div', props, { state: EMPTY_OBJECT });
    }
    it('does not throw when className is provided with minimal props', async () => {
      const { container } = await renderUpstream(() => <MinimalComponent className="test-class" />);
      expect(container.firstElementChild).not.toBeNull();
      expect(container.firstElementChild).toHaveAttribute('class', 'test-class');
    });

    it('does not throw when style is provided with minimal props', async () => {
      const { container } = await renderUpstream(() => (
        <MinimalComponent style={{ color: 'red' }} />
      ));
      expect(container.firstElementChild).not.toBeNull();
      const element = container.firstElementChild as HTMLElement;
      expect(element.style.color).toBe('red');
    });
  });
});
