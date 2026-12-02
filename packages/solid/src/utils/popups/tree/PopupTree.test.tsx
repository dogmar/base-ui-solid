import { describe, expect, it } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { render } from '@solidjs/testing-library';
import { PopupTree, usePopupTree } from './PopupTree';
import { PopupTreeRegistry } from './PopupTreeRegistry';

describe('PopupTree', () => {
  it('provides its own tree and keeps it across renders', () => {
    const seen: Array<PopupTreeRegistry | null> = [];
    function ReadTree(props: { label: string }) {
      seen.push(usePopupTree());
      return <span>{props.label}</span>;
    }

    const [label, setLabel] = createSignal('first');

    render(() => (
      <PopupTree>
        {/* Keyed on the label so each change remounts the reader, like a new React child. */}
        <Show keyed when={label()}>
          {(current) => <ReadTree label={current} />}
        </Show>
      </PopupTree>
    ));
    flush();
    expect(seen.at(-1)).toBeInstanceOf(PopupTreeRegistry);

    setLabel('second');
    flush();

    expect(seen).toHaveLength(2);
    expect(seen.at(-1)).toBe(seen[0]);
  });
});
