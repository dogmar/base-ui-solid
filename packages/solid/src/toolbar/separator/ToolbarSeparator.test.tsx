import { createRenderer, captureRenderError, describeConformance } from '#test-utils';
import { expect, describe, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Toolbar } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<Toolbar.Separator />', () => {
  it.each([
    { separatorOrientation: 'horizontal', toolbarOrientation: 'vertical' },
    { separatorOrientation: 'vertical', toolbarOrientation: 'horizontal' },
  ] as const)(
    'uses a $separatorOrientation separator in a $toolbarOrientation toolbar',
    async ({ separatorOrientation, toolbarOrientation }) => {
      render(() => (
        <Toolbar.Root orientation={toolbarOrientation}>
          <Toolbar.Separator />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      const separator = screen.getByRole('separator');
      expect(separator).toHaveAttribute('aria-orientation', separatorOrientation);
      expect(separator).toHaveAttribute('data-orientation', separatorOrientation);
    },
  );

  it('allows its orientation to be overridden', async () => {
    render(() => (
      <Toolbar.Root orientation="horizontal">
        <Toolbar.Separator orientation="horizontal" />
      </Toolbar.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('throws a descriptive error when rendered outside Toolbar.Root', async () => {
    expect(await captureRenderError(() => <Toolbar.Separator />)).toThrow(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    );
  });

  describeConformance(
    (props) => <Toolbar.Separator {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) => render(() => <Toolbar.Root>{node()}</Toolbar.Root>),
    }),
  );

  const { render: renderUpstream } = createRenderer();

  it.each([
    ['horizontal', 'vertical'],
    ['vertical', 'horizontal'],
  ] as const)(
    'uses a %s separator in a %s toolbar',
    async (separatorOrientation, toolbarOrientation) => {
      await renderUpstream(() => (
        <Toolbar.Root orientation={toolbarOrientation}>
          <Toolbar.Separator />
        </Toolbar.Root>
      ));

      expect(screen.getByRole('separator')).toHaveAttribute(
        'aria-orientation',
        separatorOrientation,
      );
    },
  );
});
