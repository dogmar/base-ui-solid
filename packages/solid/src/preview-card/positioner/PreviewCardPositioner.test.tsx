import {
  captureRenderError,
  createRenderer,
  positionerConformanceTests,
  describeConformance,
  isJSDOM,
} from '#test-utils';
import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { PreviewCard } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<PreviewCard.Positioner />', () => {
  it('throws a descriptive error when rendered outside <PreviewCard.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <PreviewCard.Positioner />)).toThrow(
        'Base UI: PreviewCardRootContext is missing. PreviewCard parts must be placed within <PreviewCard.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <PreviewCard.Portal>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <PreviewCard.Root open>
            <PreviewCard.Positioner />
          </PreviewCard.Root>
        )),
      ).toThrow('Base UI: <PreviewCard.Portal> is missing.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('applies side and align data attributes reflecting the configured placement', async () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" side="top" align="end">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('data-open');
    expect(positioner).toHaveAttribute('data-side', 'top');
    expect(positioner).toHaveAttribute('data-align', 'end');
    expect(positioner).toHaveAttribute('role', 'presentation');
  });

  it('is hidden while the preview card is closed and kept mounted', async () => {
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal keepMounted>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('hidden');
    expect(positioner).toHaveAttribute('data-closed');
  });

  describeConformance(
    (props) => <PreviewCard.Positioner {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <PreviewCard.Root open>
            <PreviewCard.Portal>{node()}</PreviewCard.Portal>
          </PreviewCard.Root>
        ));
      },
    }),
  );
});

positionerConformanceTests({
  render: createRenderer().render,
  viewport: true,
  defaultCollisionAvoidance: 'popup',
  createComponent: (props) => (
    <PreviewCard.Root {...props.root}>
      <PreviewCard.Trigger {...props.trigger} render="div">
        Trigger
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner {...props.positioner}>
          <PreviewCard.Popup {...props.popup}>
            {props.viewport ? <PreviewCard.Viewport>Popup</PreviewCard.Viewport> : 'Popup'}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  ),
});
