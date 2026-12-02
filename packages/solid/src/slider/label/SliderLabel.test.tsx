import { expect, describe, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, within } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Slider } from '../index';
import { Field } from '../../field';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Slider.Label />', () => {
  it('focuses the registered thumb when composed within a Field', async () => {
    render(() => (
      <Field.Root>
        <Slider.Root defaultValue={50}>
          <Slider.Label data-testid="label">Volume</Slider.Label>
          <Slider.Control>
            <input aria-label="Unrelated range" type="range" />
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      </Field.Root>
    ));
    await settle();

    await userEvent.click(screen.getByTestId('label'));

    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveFocus();
    expect(screen.getByRole('slider', { name: 'Unrelated range' })).not.toHaveFocus();
  });

  it('does nothing when a Field slider has no thumb to focus', async () => {
    render(() => (
      <Field.Root>
        <Slider.Root defaultValue={50}>
          <Slider.Label data-testid="label">Volume</Slider.Label>
          <Slider.Control />
        </Slider.Root>
      </Field.Root>
    ));
    await settle();

    await userEvent.click(screen.getByTestId('label'));

    expect(document.body).toHaveFocus();
  });
  it('focuses the thumb in its shadow root when the outer document has a matching ID', async () => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);
    document.body.appendChild(host);
    const unrelatedControl = document.createElement('input');
    unrelatedControl.setAttribute('aria-label', 'Unrelated control');
    document.body.appendChild(unrelatedControl);

    try {
      const { unmount } = render(
        () => (
          <Field.Root>
            <Slider.Root defaultValue={50}>
              <Slider.Label>Volume</Slider.Label>
              <Slider.Control>
                <Slider.Thumb />
              </Slider.Control>
            </Slider.Root>
          </Field.Root>
        ),
        { container },
      );
      await settle();

      try {
        const thumb = within(container).getByRole('slider');
        expect(thumb.id).not.toBe('');
        unrelatedControl.id = thumb.id;

        await user.click(within(container).getByText('Volume'));

        expect(shadowRoot.activeElement).toBe(thumb);
        expect(unrelatedControl).not.toHaveFocus();
      } finally {
        unmount();
      }
    } finally {
      host.remove();
      unrelatedControl.remove();
    }
  });
});
