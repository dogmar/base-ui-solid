import type { JSX } from '@solidjs/web';
import { createSignal } from 'solid-js';
import type { Setter, ComponentProps } from 'solid-js';
import { expect, describe, it } from 'vitest';
import { screen } from '@solidjs/testing-library';
import { createRenderer, renderWithProps } from '#test-utils';
import { useRegisteredLabelId } from './useRegisteredLabelId';

describe('useRegisteredLabelId', () => {
  const { render } = createRenderer();
  function Label(props: {
    id: string;
    setLabelId: Setter<string | undefined>;
    children: JSX.Element;
  }) {
    const registeredId = useRegisteredLabelId(
      () => props.id,
      (value) => props.setLabelId(value),
    );
    return <span id={registeredId()}>{props.children}</span>;
  }
  function Test(props: { labels: 'old' | 'both' | 'new' }) {
    const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true });
    return (
      <>
        <div data-testid="target" aria-labelledby={labelId()} />
        {props.labels !== 'new' && (
          <Label id="old-label" setLabelId={setLabelId}>
            Old
          </Label>
        )}
        {props.labels !== 'old' && (
          <Label id="new-label" setLabelId={setLabelId}>
            New
          </Label>
        )}
      </>
    );
  }
  it('does not let an older label cleanup clear a newer label', async () => {
    const { setProps } = await renderWithProps<ComponentProps<typeof Test>>(render, Test, {
      labels: 'old',
    });
    const target = screen.getByTestId('target');
    expect(target).toHaveAttribute('aria-labelledby', 'old-label');
    await setProps({ labels: 'both' });
    expect(target).toHaveAttribute('aria-labelledby', 'new-label');
    await setProps({ labels: 'new' });
    expect(target).toHaveAttribute('aria-labelledby', 'new-label');
  });
  // Deliberately omitted: "releases its id when the render element removes the id"
  // and "does not let an older label without an id clear a newer label".
  // Those cases inspect render={<span id={undefined} />}. Solid callbacks are
  // opaque, and this hook accepts an ID accessor rather than a render element.
});
