import { createSignal, flush } from 'solid-js';
import { render } from '@solidjs/testing-library';
import { Separator } from '../separator';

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
