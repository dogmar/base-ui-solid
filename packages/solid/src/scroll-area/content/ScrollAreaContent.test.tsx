import { captureRenderError, describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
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
});
