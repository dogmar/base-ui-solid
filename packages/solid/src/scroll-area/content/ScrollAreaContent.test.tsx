import { omit, flush } from 'solid-js';
import {
  renderWithProps,
  createRenderer,
  isJSDOM,
  captureRenderError,
  describeConformance,
} from '#test-utils';
import { waitFor, render, screen } from '@solidjs/testing-library';
import { describe, it, expect } from 'vitest';
import { ScrollArea } from '..';

describe('<ScrollArea.Content />', () => {
  it('throws a descriptive error when rendered outside <ScrollArea.Viewport>', async () => {
    expect(
      await captureRenderError(() => (
        <ScrollArea.Root>
          <ScrollArea.Content />
        </ScrollArea.Root>
      )),
    ).toThrow(
      'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
    );
  });

  it('supports a custom content renderer', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content data-testid="content" render={(props) => <div {...props} />} />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ));
    flush();

    expect(screen.getByTestId('content')).toBeInTheDocument();
  });

  describeConformance(
    (props) => <ScrollArea.Content {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <ScrollArea.Root>
            <ScrollArea.Viewport>{node()}</ScrollArea.Viewport>
          </ScrollArea.Root>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  it.skipIf(isJSDOM)('recomputes overflow when observed content resizes', async () => {
    function Area(props: { contentHeight: number }) {
      return (
        <ScrollArea.Root data-testid="root" style={{ width: `${100}px`, height: `${100}px` }}>
          <ScrollArea.Viewport style={{ width: '100%', height: '100%' }}>
            <ScrollArea.Content
              data-testid="content"
              style={{ height: `${props.contentHeight}px` }}
            />
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, Area, { contentHeight: 50 });
    const root = screen.getByTestId('root');

    await waitFor(() => expect(root).not.toHaveAttribute('data-has-overflow-y'));

    await setProps({ contentHeight: 1000 });

    await waitFor(() => expect(root).toHaveAttribute('data-has-overflow-y'));
  });

  it('supports a custom content renderer that does not forward its ref', async () => {
    await renderUpstream(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content
            data-testid="content"
            render={(props) => <div {...omit(props, 'ref')} />}
          />
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ));

    expect(screen.getByTestId('content')).toBeInTheDocument();
  });
});
