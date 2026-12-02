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
import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Popover.Positioner />', () => {
  it('throws a descriptive error when rendered outside <Popover.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Popover.Positioner />)).toThrow(
        'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <Popover.Portal>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <Popover.Root open>
            <Popover.Positioner />
          </Popover.Root>
        )),
      ).toThrow('Base UI: <Popover.Portal> is missing.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('applies side and align data attributes reflecting the configured placement', async () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="positioner" side="bottom" align="start">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('data-open');
    expect(positioner).toHaveAttribute('data-side', 'bottom');
    expect(positioner).toHaveAttribute('data-align', 'start');
    expect(positioner).toHaveAttribute('role', 'presentation');
  });

  it('is hidden while the popover is closed and kept mounted', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('hidden');
    expect(positioner).toHaveAttribute('data-closed');
    expect((positioner as HTMLElement).style.pointerEvents).toBe('none');
  });

  describeConformance(
    (props) => <Popover.Positioner {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Popover.Root open>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal>{node()}</Popover.Portal>
          </Popover.Root>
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
    <Popover.Root {...props.root}>
      <Popover.Trigger {...props.trigger} render="div" nativeButton={false}>
        Trigger
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner {...props.positioner}>
          <Popover.Popup {...props.popup}>
            {props.viewport ? <Popover.Viewport>Popup</Popover.Viewport> : 'Popup'}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  ),
});
