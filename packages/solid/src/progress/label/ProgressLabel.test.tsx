import { captureRenderError, createRenderer, describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Progress } from '..';

describe('<Progress.Label />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a span with role="presentation"', () => {
    render(() => (
      <Progress.Root value={40}>
        <Progress.Label data-testid="label">Upload progress</Progress.Label>
      </Progress.Root>
    ));
    const label = screen.getByTestId('label');
    expect(label.tagName).toBe('SPAN');
    expect(label).toHaveAttribute('role', 'presentation');
  });

  it('updates and clears the progress bar label association', () => {
    const [labelId, setLabelId] = createSignal('label-a');
    const [showLabel, setShowLabel] = createSignal(true);

    render(() => (
      <Progress.Root value={40}>
        <Show when={showLabel()}>
          <Progress.Label id={labelId()}>Upload progress</Progress.Label>
        </Show>
      </Progress.Root>
    ));

    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-labelledby', 'label-a');

    setLabelId('label-b');
    flush();
    expect(progressbar).toHaveAttribute('aria-labelledby', 'label-b');

    setShowLabel(false);
    flush();
    expect(progressbar).not.toHaveAttribute('aria-labelledby');
  });

  it('throws a descriptive error when rendered outside <Progress.Root>', async () => {
    expect(await captureRenderError(() => <Progress.Label />)).toThrow(
      'Base UI: ProgressRootContext is missing. Progress parts must be placed within <Progress.Root>.',
    );
  });

  describeConformance(
    (props) => <Progress.Label {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Progress.Root value={40}>{node()}</Progress.Root>);
      },
      refInstanceof: window.HTMLSpanElement,
    }),
  );

  describe('prop: render', () => {
    it('labels the progressbar with the id of the render element', async () => {
      await renderUpstream(() => (
        <Progress.Root value={30}>
          <Progress.Label render="span" id="custom">
            Upload
          </Progress.Label>
        </Progress.Root>
      ));

      expect(screen.getByText('Upload')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/progress/label/ProgressLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Progress.Root value={30}>
          <Progress.Label render="span" id={undefined}>
            Upload
          </Progress.Label>
        </Progress.Root>
      ));

      expect(screen.getByText('Upload')).not.toHaveAttribute('id');
      expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-labelledby');
    });
  });
});
