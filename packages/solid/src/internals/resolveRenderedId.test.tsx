import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { expect, vi, describe, it } from 'vitest';
import { createRenderer, renderWithProps } from '#test-utils';
import { resolveRenderedId, useRenderedId } from './resolveRenderedId';

describe('resolveRenderedId', () => {
  it('falls back to the generated id when nothing else is given', () => {
    expect(resolveRenderedId({}, 'fallback')).toBe('fallback');
  });
  it('prefers an explicit id prop', () => {
    expect(resolveRenderedId({ id: 'explicit' }, 'fallback')).toBe('explicit');
  });
  it('treats an explicitly empty id prop as no id', () => {
    expect(resolveRenderedId({ id: '' }, 'fallback')).toBe('');
  });
  it('uses the id passed directly alongside render', () => {
    expect(resolveRenderedId({ id: 'rendered', render: 'div' }, 'fallback')).toBe('rendered');
  });
  // Deliberately omitted: "treats an undefined id on a render element as no id".
  // Solid callbacks are opaque; use id="" directly to suppress the generated id.
  // Deliberately omitted: "reads a server-created render element's id".
  // React.lazy Server Component payload inspection has no Solid counterpart.
  it('ignores a render element that does not set an id', () => {
    expect(resolveRenderedId({ id: 'explicit', render: 'div' }, 'fallback')).toBe('explicit');
  });
  it('cannot see an id applied by a render function', () => {
    const render = (props: JSX.HTMLAttributes<HTMLDivElement>) => <div {...props} id="rendered" />;
    expect(resolveRenderedId({ render }, 'fallback')).toBe('fallback');
  });
});

describe('useRenderedId', () => {
  const { render } = createRenderer();
  function Test(props: {
    defaultId?: string;
    id?: string;
    onIdChange: (id: string | undefined) => void;
  }) {
    const [resolvedId, ref] = useRenderedId(
      props,
      () => props.defaultId,
      (id) => props.onIdChange(id),
    );
    return <div ref={ref} id={resolvedId() || undefined} />;
  }
  it('does not publish a generated fallback as an override', async () => {
    const onIdChange = vi.fn();
    await render(() => <Test defaultId="fallback" onIdChange={onIdChange} />);
    expect(onIdChange).toHaveBeenLastCalledWith(undefined);
  });
  it('publishes the id that lands on the rendered element', async () => {
    const onIdChange = vi.fn();
    await render(() => <Test defaultId="fallback" id="render-id" onIdChange={onIdChange} />);
    expect(onIdChange).toHaveBeenLastCalledWith('render-id');
  });
  it('publishes an empty string for an explicitly empty id', async () => {
    const onIdChange = vi.fn();
    await render(() => <Test defaultId="fallback" id="" onIdChange={onIdChange} />);
    expect(onIdChange).toHaveBeenLastCalledWith('');
  });
  it('clears an explicit id after it is removed', async () => {
    const onIdChange = vi.fn();
    const { setProps } = await renderWithProps(render, Test, {
      defaultId: 'fallback',
      id: 'component-id' as string | undefined,
      onIdChange,
    });
    expect(onIdChange).toHaveBeenLastCalledWith('component-id');
    await setProps({ id: undefined });
    expect(onIdChange).toHaveBeenLastCalledWith(undefined);
  });
  it('releases the override when the element unmounts', async () => {
    const onIdChange = vi.fn();
    function App(props: { mounted: boolean }) {
      return (
        <Show when={props.mounted}>
          <Test defaultId="fallback" id="explicit" onIdChange={onIdChange} />
        </Show>
      );
    }
    const { setProps } = await renderWithProps(render, App, { mounted: true });
    expect(onIdChange).toHaveBeenLastCalledWith('explicit');
    onIdChange.mockClear();
    await setProps({ mounted: false });
    expect(onIdChange).toHaveBeenLastCalledWith(undefined);
  });
});
