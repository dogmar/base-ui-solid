import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Separator } from '../separator';
import { Switch } from '../switch';
import { Popover } from '../popover';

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
