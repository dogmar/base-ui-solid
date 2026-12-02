import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { describeConformance, isJSDOM } from '#test-utils';
import { PreviewCard } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<PreviewCard.Positioner />', () => {
  it('throws a descriptive error when rendered outside <PreviewCard.Root>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() => render(() => <PreviewCard.Positioner />)).toThrow(
        'Base UI: PreviewCardRootContext is missing. PreviewCard parts must be placed within <PreviewCard.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <PreviewCard.Portal>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() =>
        render(() => (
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
