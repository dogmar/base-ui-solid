import { act } from '#test-utils';
import { vi, expect, describe, it, beforeEach, afterEach } from 'vitest';
import { createSignal, For, Show, onCleanup } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';

import { useTestInteractionStore } from '../../../../test/popupStoreTestUtils';
import { useTypeahead } from './useTypeahead';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

interface CommonProps {
  open?: boolean;
  onMatch?: ((index: number) => void) | undefined;
  onTyping?: ((isTyping: boolean) => void) | undefined;
  list?: Array<string> | undefined;
}

function Combobox(props: CommonProps) {
  const [open, setOpen] = createSignal(true, { ownedWrite: true });
  const [activeIndex, setActiveIndex] = createSignal<null | number>(null, { ownedWrite: true });
  const { refs, store } = useTestInteractionStore({
    get open() {
      return props.open ?? open();
    },
    onOpenChange: (nextOpen) => setOpen(nextOpen),
  });
  const listRef = { current: (props.list ?? ['one', 'two', 'three']) as Array<string | null> };
  const typeahead = useTypeahead(store, {
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    onMatch(index) {
      setActiveIndex(index);
      props.onMatch?.(index);
    },
    get onTyping() {
      return props.onTyping;
    },
  });

  return (
    <>
      <input
        role="combobox"
        aria-expanded={(props.open ?? open()) ? 'true' : 'false'}
        aria-controls="test-listbox"
        ref={refs.setReference}
        {...typeahead.reference}
      />
      <div role="listbox" id="test-listbox" ref={refs.setFloating} {...typeahead.floating} />
    </>
  );
}

function ComboboxWithElementsRef(props: {
  onMatch?: ((index: number) => void) | undefined;
  list?: Array<string> | undefined;
  hiddenIndices?: Array<number> | undefined;
}) {
  const [activeIndex, setActiveIndex] = createSignal<null | number>(null, { ownedWrite: true });
  const [open, setOpen] = createSignal(true, { ownedWrite: true });
  const { refs, store } = useTestInteractionStore({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const list = props.list ?? ['apple', 'apricot', 'banana'];
  const listRef = { current: list as Array<string | null> };
  const elementsRef = { current: [] as Array<HTMLElement | null> };
  const typeahead = useTypeahead(store, {
    listRef,
    elementsRef,
    get activeIndex() {
      return activeIndex();
    },
    onMatch(index) {
      setActiveIndex(index);
      props.onMatch?.(index);
    },
  });

  function FloatingList() {
    onCleanup(() => {
      refs.setFloating(null);
      elementsRef.current = [];
    });
    return (
      <div role="listbox" id="test-listbox" ref={refs.setFloating} {...typeahead.floating}>
        <For each={list}>
          {(value, index) => (
            <div
              role="option"
              aria-selected={activeIndex() === index() ? 'true' : 'false'}
              style={props.hiddenIndices?.includes(index()) ? { display: 'none' } : undefined}
              ref={(node: HTMLElement) => {
                elementsRef.current[index()] = node;
              }}
            >
              {value}
            </div>
          )}
        </For>
      </div>
    );
  }

  return (
    <>
      <input
        role="combobox"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls="test-listbox"
        ref={refs.setReference}
        {...typeahead.reference}
      />
      <Show when={open()}>
        <FloatingList />
      </Show>
    </>
  );
}

describe('useTypeahead', () => {
  it('passes the matching keydown event to onMatch', async () => {
    const onMatch = vi.fn();
    function App() {
      const { refs, store } = useTestInteractionStore({ open: true });
      const typeahead = useTypeahead(store, {
        listRef: { current: ['one', 'two', 'three'] },
        activeIndex: null,
        onMatch,
      });
      return (
        <>
          <input
            role="combobox"
            aria-controls="list"
            aria-expanded="true"
            ref={refs.setReference}
            {...typeahead.reference}
          />
          <ul id="list" role="listbox">
            <li role="option" aria-selected="false">
              two
            </li>
          </ul>
        </>
      );
    }
    render(() => <App />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('t');
    expect(onMatch).toHaveBeenCalledTimes(1);
    expect(onMatch.mock.lastCall?.[0]).toBe(1);
    expect(onMatch.mock.lastCall?.[1].type).toBe('keydown');
    expect(onMatch.mock.lastCall?.[1].key).toBe('t');
  });

  it('rapidly focuses list items when they start with the same letter', async () => {
    const spy = vi.fn();
    render(() => <Combobox onMatch={spy} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('t');
    expect(spy).toHaveBeenCalledWith(1);

    await userEvent.keyboard('t');
    expect(spy).toHaveBeenCalledWith(2);

    await userEvent.keyboard('t');
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('bails out of rapid focus of first letter if the list contains a string that starts with two of the same letter', async () => {
    const spy = vi.fn();
    render(() => <Combobox onMatch={spy} list={['apple', 'aaron', 'apricot']} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenCalledWith(0);

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenCalledWith(0);
  });

  // Solid does not replay effects in Strict Mode.
  it.each([false])(
    'starts from the current activeIndex and correctly loops (strict: %s)',
    async () => {
      const spy = vi.fn();
      render(() => <Combobox onMatch={spy} list={['Toy Story 2', 'Toy Story 3', 'Toy Story 4']} />);

      await userEvent.click(screen.getByRole('combobox'));

      await userEvent.keyboard('t');
      await userEvent.keyboard('o');
      await userEvent.keyboard('y');
      expect(spy).toHaveBeenCalledWith(0);

      spy.mockReset();

      await userEvent.keyboard('t');
      await userEvent.keyboard('o');
      await userEvent.keyboard('y');
      expect(spy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(750);

      await userEvent.keyboard('t');
      await userEvent.keyboard('o');
      await userEvent.keyboard('y');
      expect(spy).toHaveBeenCalledWith(1);

      vi.advanceTimersByTime(750);

      await userEvent.keyboard('t');
      await userEvent.keyboard('o');
      await userEvent.keyboard('y');
      expect(spy).toHaveBeenCalledWith(2);

      vi.advanceTimersByTime(750);

      await userEvent.keyboard('t');
      await userEvent.keyboard('o');
      await userEvent.keyboard('y');
      expect(spy).toHaveBeenCalledWith(0);
    },
  );

  it('capslock characters continue to match', async () => {
    const spy = vi.fn();
    render(() => <Combobox onMatch={spy} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('{CapsLock}t');
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('does not depend on locale-sensitive lowercasing', async () => {
    const toLocaleLowerCase = String.prototype.toLocaleLowerCase;
    const toLocaleLowerCaseSpy = vi
      .spyOn(String.prototype, 'toLocaleLowerCase')
      .mockImplementation(function lowerWithTurkishLocale(this: string) {
        return toLocaleLowerCase.call(this, 'tr');
      });

    try {
      const spy = vi.fn();
      render(() => <Combobox onMatch={spy} list={['Istanbul']} />);

      await userEvent.click(screen.getByRole('combobox'));

      await userEvent.keyboard('i');
      expect(spy).toHaveBeenCalledWith(0);
    } finally {
      toLocaleLowerCaseSpy.mockRestore();
    }
  });

  function App1(props: CommonProps & { list: Array<string> }) {
    const [open, setOpen] = createSignal(true, { ownedWrite: true });
    const [activeIndex, setActiveIndex] = createSignal<null | number>(null, { ownedWrite: true });
    const { refs, store } = useTestInteractionStore({
      get open() {
        return open();
      },
      onOpenChange: setOpen,
    });
    const listRef = { current: props.list as Array<string | null> };
    const typeahead = useTypeahead(store, {
      listRef,
      get activeIndex() {
        return activeIndex();
      },
      onMatch(index) {
        setActiveIndex(index);
        props.onMatch?.(index);
      },
    });
    let inputRef: HTMLInputElement | undefined;

    return (
      <>
        <div
          tabindex={0}
          role="combobox"
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls="test-listbox"
          ref={refs.setReference}
          {...typeahead.reference}
          onClick={() => inputRef?.focus()}
        >
          <input
            ref={(node: HTMLInputElement) => {
              inputRef = node;
            }}
            readonly
          />
        </div>
        <Show when={open()}>
          <div ref={refs.setFloating} {...typeahead.floating}>
            <For each={props.list}>
              {(value, index) => (
                <div
                  role="option"
                  tabindex={index() === activeIndex() ? 0 : -1}
                  aria-selected={index() === activeIndex() ? 'true' : 'false'}
                >
                  {value}
                </div>
              )}
            </For>
          </div>
        </Show>
      </>
    );
  }

  it('matches when focus is within reference', async () => {
    const spy = vi.fn();
    render(() => <App1 onMatch={spy} list={['one', 'two', 'three']} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('t');
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('matches when focus is within floating', async () => {
    const spy = vi.fn();
    render(() => <App1 onMatch={spy} list={['one', 'two', 'three']} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('t');
    const option = await screen.findByRole('option', { selected: true });
    expect(option.textContent).toBe('two');
    option.focus();
    expect(option).toHaveFocus();

    await userEvent.keyboard('h');
    expect((await screen.findByRole('option', { selected: true })).textContent).toBe('three');
  });

  it('onTyping is called with typing activity', async () => {
    const spy = vi.fn();
    render(() => <Combobox onTyping={spy} list={['one', 'two', 'three']} />);

    screen.getByRole('combobox').focus();

    await userEvent.keyboard('t');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(true);

    vi.advanceTimersByTime(750);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it('onTyping is called when the popup closes without moving focus', async () => {
    const spy = vi.fn();
    const [open, setOpen] = createSignal(true);
    render(() => <Combobox open={open()} onTyping={spy} />);
    expect(spy).not.toHaveBeenCalled();

    act(() => screen.getByRole('combobox').focus());
    await userEvent.keyboard('t');
    expect(spy.mock.calls).toEqual([[true]]);
    act(() => setOpen(false));
    expect(spy.mock.calls).toEqual([[true], [false]]);
    vi.advanceTimersByTime(750);
    expect(spy.mock.calls).toEqual([[true], [false]]);
    act(() => setOpen(true));
    expect(spy.mock.calls).toEqual([[true], [false]]);
  });

  it('skips hidden items when matching with elementsRef', async () => {
    const spy = vi.fn();
    render(() => <ComboboxWithElementsRef onMatch={spy} hiddenIndices={[0]} />);

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('does not let hidden double-letter items block rapid cycling with elementsRef', async () => {
    const spy = vi.fn();
    render(() => (
      <ComboboxWithElementsRef
        onMatch={spy}
        list={['aaron', 'apple', 'avocado']}
        hiddenIndices={[0]}
      />
    ));

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenLastCalledWith(1);

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenLastCalledWith(2);
  });

  it('skips visibility:hidden items when matching with elementsRef', async () => {
    const spy = vi.fn();
    render(() => <ComboboxWithElementsRef onMatch={spy} />);

    const apple = screen.getByRole('option', { name: 'apple' });

    apple.style.visibility = 'hidden';

    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.keyboard('a');
    expect(spy).toHaveBeenCalledWith(1);
  });
});
