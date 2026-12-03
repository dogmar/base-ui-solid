import { createSignal, flush } from 'solid-js';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { hiddenInputSizeTests, createRenderer, describeConformance } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Radio } from '../../radio';
import { RadioGroup } from '../../radio-group';
import { Field } from '../../field';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<Radio.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a span with role="radio" and a hidden input beside', async () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="a" data-testid="radio" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    const radio = screen.getByTestId('radio');
    expect(radio.tagName).toBe('SPAN');
    expect(radio).toHaveAttribute('role', 'radio');
    expect(radio).toHaveAttribute('aria-checked', 'false');

    const input = radio.nextElementSibling as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('type', 'radio');
    expect(input).toHaveAttribute('aria-hidden', 'true');
  });

  it('sets checked and unchecked data attributes', async () => {
    render(() => (
      <RadioGroup defaultValue="checked">
        <Radio.Root value="checked" data-testid="checked" />
        <Radio.Root value="unchecked" data-testid="unchecked" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('checked')).toHaveAttribute('data-checked');
    expect(screen.getByTestId('checked')).not.toHaveAttribute('data-unchecked');
    expect(screen.getByTestId('unchecked')).toHaveAttribute('data-unchecked');
    expect(screen.getByTestId('unchecked')).not.toHaveAttribute('data-checked');
  });

  it('uses string aria-checked values', async () => {
    render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" data-testid="a" />
        <Radio.Root value="b" data-testid="b" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('a').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('b').getAttribute('aria-checked')).toBe('false');
  });

  it('does not forward `value` prop', async () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="test" data-testid="radio-root" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('radio-root')).not.toHaveAttribute('value');
  });

  it('allows `null` value', async () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value={null} data-testid="radio-null" />
        <Radio.Root value="a" data-testid="radio-a" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    const radioNull = screen.getByTestId('radio-null');
    const radioA = screen.getByTestId('radio-a');

    fireEvent.click(radioNull);
    await flushMicrotasks();
    expect(radioNull).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(radioA);
    await flushMicrotasks();
    expect(radioNull).toHaveAttribute('aria-checked', 'false');
  });

  it('sets `aria-labelledby` from a sibling label associated with the hidden input', async () => {
    render(() => (
      <div>
        <label for="radio-input">Label</label>
        <RadioGroup>
          <Radio.Root value="a" id="radio-input" />
        </RadioGroup>
      </div>
    ));
    await flushMicrotasks();

    const label = screen.getByText('Label');
    expect(label.id).not.toBe('');
    expect(screen.getByRole('radio')).toHaveAttribute('aria-labelledby', label.id);
  });

  describe('prop: onClick', () => {
    it('propagates a single click event to ancestors per user click', async () => {
      const handleParentClick = vi.fn();
      render(() => (
        <RadioGroup>
          {}
          <div onClick={handleParentClick}>
            <Radio.Root value="a" data-testid="radio" />
          </div>
        </RadioGroup>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('radio'));
      await flushMicrotasks();

      expect(handleParentClick).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('radio')).toHaveAttribute('aria-checked', 'true');
    });

    it('does not propagate to ancestors when stopPropagation() is called', async () => {
      const handleParentClick = vi.fn();
      render(() => (
        <RadioGroup>
          {}
          <div onClick={handleParentClick}>
            <Radio.Root
              value="a"
              data-testid="radio"
              onClick={(event: MouseEvent) => event.stopPropagation()}
            />
          </div>
        </RadioGroup>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('radio'));
      await flushMicrotasks();

      expect(handleParentClick).toHaveBeenCalledTimes(0);
      expect(screen.getByTestId('radio')).toHaveAttribute('aria-checked', 'true');
    });

    it('does not propagate a click to ancestors when selecting with arrow keys', async () => {
      const handleParentClick = vi.fn();
      render(() => (
        <div onClick={handleParentClick}>
          <RadioGroup defaultValue="a">
            <Radio.Root value="a" data-testid="radio-a" />
            <Radio.Root value="b" data-testid="radio-b" />
          </RadioGroup>
        </div>
      ));
      await flushMicrotasks();

      await userEvent.click(screen.getByTestId('radio-a'));
      await flushMicrotasks();
      handleParentClick.mockClear();

      fireEvent.keyDown(screen.getByTestId('radio-a'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('radio-b')).toHaveAttribute('aria-checked', 'true');
      expect(handleParentClick).toHaveBeenCalledTimes(0);
    });

    it.each([false, true])(
      'propagates a single click event to ancestors per user click (nativeButton=%s)',
      async (nativeButton) => {
        const handleParentClick = vi.fn();
        await renderUpstream(() => (
          <RadioGroup>
            <div onClick={handleParentClick}>
              <Radio.Root
                value="a"
                nativeButton={nativeButton}
                render={nativeButton ? 'button' : 'span'}
                data-testid="radio"
              />
            </div>
          </RadioGroup>
        ));

        fireEvent.click(screen.getByTestId('radio'));

        expect(handleParentClick).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('radio')).toHaveAttribute('aria-checked', 'true');
      },
    );

    it.each([false, true])(
      'does not propagate to ancestors when stopPropagation() is called (nativeButton=%s)',
      async (nativeButton) => {
        const handleParentClick = vi.fn();
        await renderUpstream(() => (
          <RadioGroup>
            <div onClick={handleParentClick}>
              <Radio.Root
                value="a"
                nativeButton={nativeButton}
                render={nativeButton ? 'button' : 'span'}
                data-testid="radio"
                onClick={(event: MouseEvent) => event.stopPropagation()}
              />
            </div>
          </RadioGroup>
        ));

        fireEvent.click(screen.getByTestId('radio'));

        expect(handleParentClick).toHaveBeenCalledTimes(0);
        expect(screen.getByTestId('radio')).toHaveAttribute('aria-checked', 'true');
      },
    );
  });

  describe('prop: disabled', () => {
    it('uses aria-disabled instead of HTML disabled', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" disabled data-testid="radio" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const radio = screen.getByTestId('radio');
      expect(radio).not.toHaveAttribute('disabled');
      expect(radio).toHaveAttribute('aria-disabled', 'true');
    });

    it('disables the hidden input', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" disabled data-testid="radio" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const input = screen.getByTestId('radio').nextElementSibling as HTMLInputElement;
      expect(input).toHaveAttribute('disabled');
    });

    it('does not acquire the field focused state when focused programmatically', async () => {
      render(() => (
        <Field.Root data-testid="field">
          <Radio.Root value="a" disabled data-testid="radio" />
        </Field.Root>
      ));
      await flushMicrotasks();

      const radio = screen.getByTestId('radio');
      radio.focus();
      await flushMicrotasks();

      expect(radio).toHaveFocus();
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
    });

    it('keeps the tab stop on a checked radio that is disabled', async () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" disabled data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1');
    });
  });

  describe('prop: required', () => {
    it('applies [data-required] and aria attributes', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" required data-testid="radio" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const radio = screen.getByTestId('radio');
      const input = radio.nextElementSibling as HTMLInputElement;

      expect(radio).toHaveAttribute('data-required', '');
      expect(input).toHaveAttribute('required');
    });
  });

  describe('prop: readOnly', () => {
    it('applies [data-readonly] and prevents state changes', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" readOnly data-testid="radio" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const radio = screen.getByTestId('radio');
      expect(radio).toHaveAttribute('data-readonly', '');

      fireEvent.click(radio);
      await flushMicrotasks();

      expect(radio).toHaveAttribute('aria-checked', 'false');
    });

    it('acquires the field focused state on focus', async () => {
      render(() => (
        <Field.Root data-testid="field">
          <Radio.Root value="a" readOnly data-testid="radio" />
        </Field.Root>
      ));
      await flushMicrotasks();

      screen.getByTestId('radio').focus();
      await flushMicrotasks();

      expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
    });
  });

  it('prefers `aria-label` over an associated label', async () => {
    render(() => (
      <RadioGroup>
        <label>
          <Radio.Root value="a" aria-label="Apple" />
          Apple
        </label>
      </RadioGroup>
    ));
    await flushMicrotasks();

    const radio = screen.getByRole('radio');
    expect(radio).not.toHaveAttribute('aria-labelledby');
    expect(radio).toHaveAccessibleName('Apple');
  });

  describe('hidden input', () => {
    it('grows to a 1px box when reported invalid', async () => {
      const { container } = render(() => (
        <RadioGroup required>
          <Radio.Root value="a" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const input = container.querySelector<HTMLInputElement>('input[aria-hidden]')!;
      // Unnamed radios are never missing a value, so fail the way Field validation does.
      input.setCustomValidity('Invalid');
      expect(input.style.width).not.toBe('1px');

      input.reportValidity();

      expect(input.style.width).toBe('1px');
      expect(input.style.height).toBe('1px');
    });
  });

  describeConformance(
    (props) => <Radio.Root value="" {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      testRenderPropWith: 'span',
      button: true,
      render,
    }),
  );

  it('associates `id` with the native button when `nativeButton=true`', async () => {
    await renderUpstream(() => (
      <div>
        <label data-testid="label" for="myRadio">
          A
        </label>

        <RadioGroup defaultValue="b">
          <Radio.Root value="a" id="myRadio" nativeButton render="button" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      </div>
    ));

    const radioA = screen.getByTestId('a');
    expect(radioA).toHaveAttribute('id', 'myRadio');

    const hiddenInput = radioA.nextElementSibling as HTMLInputElement | null;
    expect(hiddenInput?.tagName).toBe('INPUT');
    expect(hiddenInput).not.toHaveAttribute('id', 'myRadio');

    expect(radioA).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByTestId('label'));
    expect(radioA).toHaveAttribute('aria-checked', 'true');
  });

  it("prefers a render element's `aria-label` over an associated label", async () => {
    await renderUpstream(() => (
      <RadioGroup>
        <label>
          <Radio.Root value="a" render="span" aria-label="Apple" />
          Apple
        </label>
      </RadioGroup>
    ));

    const radio = screen.getByRole('radio');
    expect(radio).not.toHaveAttribute('aria-labelledby');
    expect(radio).toHaveAccessibleName('Apple');
  });

  it('updates fallback `aria-labelledby` when the hidden input id changes', async () => {
    function TestCase() {
      const [id, setId] = createSignal('radio-input-a');

      return (
        <>
          <label for="radio-input-a">Label A</label>
          <label for="radio-input-b">Label B</label>
          <RadioGroup>
            <Radio.Root value="a" id={id()} />
          </RadioGroup>
          <button type="button" onClick={() => setId('radio-input-b')}>
            Toggle
          </button>
        </>
      );
    }

    await renderUpstream(() => <TestCase />);

    const radio = screen.getByRole('radio');
    const labelA = screen.getByText('Label A');

    expect(labelA.id).not.toBe('');
    expect(radio).toHaveAttribute('aria-labelledby', labelA.id);

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));

    const labelB = screen.getByText('Label B');

    await waitFor(() => {
      expect(radio).toHaveAttribute('aria-labelledby', labelB.id);
    });
    expect(labelB.id).not.toBe('');
    expect(labelB.id).not.toBe(labelA.id);
  });
});

hiddenInputSizeTests({
  render: createRenderer().render,
  createComponent: (props) => (
    <RadioGroup {...props}>
      <Radio.Root value="a" />
    </RadioGroup>
  ),
});
