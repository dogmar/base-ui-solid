import { captureRenderError } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Separator } from '../separator';
import { Switch } from '../switch';
import { Popover } from '../popover';
import { Toolbar } from '../toolbar';
import { useRender } from '../use-render';
import { useRenderElement } from './useRenderElement';
import type { HTMLProps } from './types';

describe('useRenderElement children', () => {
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
