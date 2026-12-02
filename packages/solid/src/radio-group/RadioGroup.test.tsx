import { isJSDOM , createRenderer , act , describeConformance } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Radio } from '../radio';
import { Field } from '../field';
import { Form } from '../form';
import { DirectionProvider } from '../direction-provider';
import type { TextDirection } from '../direction-provider';
import { RadioGroup } from '.';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<RadioGroup />', () => {
  it('renders a `radiogroup`', async () => {
    render(() => <RadioGroup aria-label="My Radio Group" />);
    await flushMicrotasks();

    expect(screen.queryByRole('radiogroup', { name: 'My Radio Group' })).not.toBe(null);
  });

  describe('extra props', () => {
    it('can override the built-in attributes', async () => {
      const { container } = render(() => <RadioGroup role="switch" />);
      await flushMicrotasks();

      expect(container.firstElementChild as HTMLElement).toHaveAttribute('role', 'switch');
    });
  });

  describe('prop: id', () => {
    it('is forwarded to the root element', async () => {
      render(() => <RadioGroup id="group-id" />);
      await flushMicrotasks();

      expect(screen.getByRole('radiogroup')).toHaveAttribute('id', 'group-id');
    });
  });

  describe('prop: onValueChange', () => {
    it('should call onValueChange when an item is clicked', async () => {
      const handleChange = vi.fn();
      render(() => (
        <RadioGroup onValueChange={handleChange}>
          <Radio.Root value="a" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      expect(handleChange.mock.calls.length).toBe(1);
      expect(handleChange.mock.calls[0][0]).toBe('a');
    });

    it('should report keyboard modifier event properties when calling onValueChange', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn((value, eventDetails) => eventDetails);

      render(() => (
        <RadioGroup onValueChange={handleChange}>
          <Radio.Root value="a" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const item = screen.getByTestId('item');

      await user.keyboard('{Shift>}');
      await user.click(item);
      await user.keyboard('{/Shift}');
      await flushMicrotasks();

      expect(handleChange.mock.calls.length).toBe(1);
      expect(handleChange.mock.results[0]?.value.event.shiftKey).toBe(true);
    });

    it('should select an item with Space on keyup', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(() => (
        <RadioGroup onValueChange={handleChange}>
          <Radio.Root value="a" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const item = screen.getByTestId('item');
      item.focus();
      await flushMicrotasks();

      await user.keyboard('[Space>]');
      await flushMicrotasks();

      expect(handleChange).not.toHaveBeenCalled();

      await user.keyboard('[/Space]');
      await flushMicrotasks();

      expect(handleChange).toHaveBeenCalledOnce();
      expect(handleChange).toHaveBeenLastCalledWith('a', expect.anything());
    });

    it('should not select an item with Enter', async () => {
      const handleChange = vi.fn();
      render(() => (
        <RadioGroup onValueChange={handleChange}>
          <Radio.Root value="a" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const item = screen.getByTestId('item');
      item.focus();
      await flushMicrotasks();

      await userEvent.keyboard('[Enter]');
      await flushMicrotasks();

      expect(handleChange).not.toHaveBeenCalled();
      expect(item).toHaveAttribute('aria-checked', 'false');
    });

    it('does not change state when canceled via a root click', async () => {
      render(() => (
        <Field.Root>
          <RadioGroup onValueChange={(_, eventDetails) => eventDetails.cancel()}>
            <Radio.Root value="a" data-testid="item" />
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const group = screen.getByRole('radiogroup');
      const item = screen.getByTestId('item');
      const input = document.querySelector<HTMLInputElement>('input[type="radio"]');

      await userEvent.click(item);
      await flushMicrotasks();

      expect(item).toHaveAttribute('aria-checked', 'false');
      expect(input?.checked).toBe(false);
      expect(group).not.toHaveAttribute('data-touched');
      expect(group).not.toHaveAttribute('data-dirty');
      expect(group).not.toHaveAttribute('data-filled');
    });

    it('does not change state when canceled via a hidden input click', async () => {
      render(() => (
        <Field.Root>
          <RadioGroup onValueChange={(_, eventDetails) => eventDetails.cancel()}>
            <Radio.Root value="a" data-testid="item" />
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const group = screen.getByRole('radiogroup');
      const item = screen.getByTestId('item');
      const input = document.querySelector<HTMLInputElement>('input[type="radio"]');

      expect(input).not.toBe(null);
      if (!input) {
        return;
      }

      await userEvent.click(input);
      await flushMicrotasks();

      expect(item).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(group).not.toHaveAttribute('data-touched');
      expect(group).not.toHaveAttribute('data-dirty');
      expect(group).not.toHaveAttribute('data-filled');
    });

    it('does not change state when canceled via arrow key navigation', async () => {
      render(() => (
        <Field.Root>
          <RadioGroup onValueChange={(_, eventDetails) => eventDetails.cancel()}>
            <Radio.Root value="a" data-testid="a" />
            <Radio.Root value="b" data-testid="b" />
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const group = screen.getByRole('radiogroup');
      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');
      const inputs = document.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      a.focus();
      await flushMicrotasks();

      fireEvent.keyDown(a, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(b).toHaveFocus();
      expect(a).toHaveAttribute('aria-checked', 'false');
      expect(b).toHaveAttribute('aria-checked', 'false');
      expect(inputs[0]?.checked).toBe(false);
      expect(inputs[1]?.checked).toBe(false);
      expect(group).not.toHaveAttribute('data-dirty');
      expect(group).not.toHaveAttribute('data-filled');
    });
  

    it('should report keyboard modifier event properties when calling onCheckedChange', async () => {
      const handleChange = vi.fn((value, eventDetails) => eventDetails);

      const { user } = await renderUpstream(() => (
        <RadioGroup onValueChange={handleChange}>
          <Radio.Root value="a" data-testid="item" />
        </RadioGroup>
      ));

      const item = screen.getByTestId('item');

      await user.keyboard('{Shift>}');
      await user.click(item);
      await user.keyboard('{/Shift}');

      expect(handleChange.mock.calls.length).toBe(1);
      expect(handleChange.mock.results[0]?.value.event.shiftKey).toBe(true);
    });
  
});

  describe('prop: value', () => {
    it('controls the checked state', async () => {
      const [value, setValue] = createSignal<string>('a');

      render(() => (
        <RadioGroup value={value()}>
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');

      expect(a).toHaveAttribute('aria-checked', 'true');
      expect(b).toHaveAttribute('aria-checked', 'false');

      setValue('b');
      await flushMicrotasks();

      expect(a).toHaveAttribute('aria-checked', 'false');
      expect(b).toHaveAttribute('aria-checked', 'true');
    });

    it('does not update the uncontrolled state without onValueChange committing', async () => {
      render(() => (
        <RadioGroup value="a">
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('b'));
      await flushMicrotasks();

      expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false');
    });
  });

  describe('prop: defaultValue', () => {
    it('selects the matching radio initially and updates on interaction', async () => {
      render(() => (
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');

      expect(a).toHaveAttribute('aria-checked', 'true');
      expect(b).toHaveAttribute('aria-checked', 'false');

      fireEvent.click(b);
      await flushMicrotasks();

      expect(a).toHaveAttribute('aria-checked', 'false');
      expect(b).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('prop: disabled', () => {
    it('should have the `aria-disabled` attribute', async () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="a" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('radio')).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('radio')).toHaveAttribute('data-disabled');
      const input = document.querySelector('input[type="radio"]');
      expect(input).toHaveAttribute('disabled');
    });

    it('should not have the aria attribute when `disabled` is not set', async () => {
      render(() => <RadioGroup />);
      await flushMicrotasks();

      expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-disabled');
    });

    it('should not change its state when clicked', async () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const item = screen.getByTestId('item');

      expect(item).toHaveAttribute('aria-checked', 'false');

      fireEvent.click(item);
      await flushMicrotasks();

      expect(item).toHaveAttribute('aria-checked', 'false');
    });
  });

  describe('prop: disabled (tab order)', () => {
    it('is not a tab stop when the whole group is disabled', async () => {
      const user = userEvent.setup();
      render(() => (
        <div>
          <button type="button">Before</button>
          <RadioGroup disabled>
            <Radio.Root value="a" data-testid="a" />
            <Radio.Root value="b" data-testid="b" />
          </RadioGroup>
          <button type="button">After</button>
        </div>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1');

      await user.tab();
      expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    });

    it('lets a tabIndex prop override the disabled group tab index', async () => {
      render(() => (
        <RadioGroup disabled>
          <Radio.Root value="a" tabindex={0} data-testid="a" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0');
    });
  });

  describe('prop: readOnly', () => {
    it('should have the `aria-readonly` attribute', async () => {
      render(() => <RadioGroup readOnly />);
      await flushMicrotasks();

      expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-readonly', 'true');
    });

    it('should not have the aria attribute when `readOnly` is not set', async () => {
      render(() => <RadioGroup />);
      await flushMicrotasks();

      expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-readonly');
    });

    it('should not change its state when clicked', async () => {
      render(() => (
        <RadioGroup readOnly>
          <Radio.Root value="" data-testid="item" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const item = screen.getByTestId('item');

      expect(item).toHaveAttribute('aria-checked', 'false');

      fireEvent.click(item);
      await flushMicrotasks();

      expect(item).toHaveAttribute('aria-checked', 'false');
    });
  });

  it('should update its state if the underlying input is toggled', async () => {
    render(() => (
      <RadioGroup data-testid="root">
        <Radio.Root value="" data-testid="item" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    const group = screen.getByTestId('root');
    const item = screen.getByTestId('item');

    const input = group.querySelector<HTMLInputElement>('input')!;

    fireEvent.click(input);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'true');
  });

  it('should place the style hooks on the root and subcomponents', async () => {
    render(() => (
      <RadioGroup defaultValue="1" disabled readOnly required>
        <Radio.Root value="1" data-testid="item">
          <Radio.Indicator data-testid="indicator" />
        </Radio.Root>
      </RadioGroup>
    ));
    await flushMicrotasks();

    const root = screen.getByRole('radiogroup');
    const item = screen.getByTestId('item');
    const indicator = screen.getByTestId('indicator');

    expect(root).toHaveAttribute('data-disabled', '');
    expect(root).toHaveAttribute('data-readonly', '');
    expect(root).toHaveAttribute('data-required', '');

    expect(item).toHaveAttribute('data-checked', '');
    expect(item).toHaveAttribute('data-disabled', '');
    expect(item).toHaveAttribute('data-readonly', '');
    expect(item).toHaveAttribute('data-required', '');

    expect(indicator).toHaveAttribute('data-checked', '');
    expect(indicator).toHaveAttribute('data-disabled', '');
    expect(indicator).toHaveAttribute('data-readonly', '');
    expect(indicator).toHaveAttribute('data-required', '');
  });

  it('should set the name attribute on each radio input', async () => {
    render(() => (
      <RadioGroup name="radio-group">
        <Radio.Root value="a" data-testid="radio" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    const radio = screen.getByTestId('radio');
    const input = radio.nextElementSibling as HTMLInputElement;

    expect(input).toHaveAttribute('name', 'radio-group');
    expect(input.value).toBe('a');
  });

  describe('prop: inputRef', () => {
    it('points inputRef to the checked radio input when present', async () => {
      const groupInputRef: { current: HTMLInputElement | null } = { current: null };

      render(() => (
        <RadioGroup defaultValue="a" inputRef={groupInputRef}>
          <Radio.Root value="a" data-testid="radio-a" />
          <Radio.Root value="b" data-testid="radio-b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const radioA = screen.getByTestId('radio-a');
      const radioB = screen.getByTestId('radio-b');
      const inputA = radioA.nextElementSibling as HTMLInputElement;
      const inputB = radioB.nextElementSibling as HTMLInputElement;

      expect(groupInputRef.current).toBe(inputA);

      fireEvent.click(radioB);
      await flushMicrotasks();

      expect(groupInputRef.current).toBe(inputB);
    });

    it('supports inputRef as a function', async () => {
      const inputRefSpy = vi.fn();

      render(() => (
        <RadioGroup defaultValue="a" inputRef={inputRefSpy}>
          <Radio.Root value="a" data-testid="radio-a" />
          <Radio.Root value="b" data-testid="radio-b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const radioA = screen.getByTestId('radio-a');
      const radioB = screen.getByTestId('radio-b');
      const inputA = radioA.nextElementSibling as HTMLInputElement;
      const inputB = radioB.nextElementSibling as HTMLInputElement;

      fireEvent.click(radioB);
      await flushMicrotasks();

      expect(inputRefSpy.mock.calls.some((args) => args[0] === inputA)).toBe(true);
      expect(inputRefSpy.mock.calls.some((args) => args[0] === inputB)).toBe(true);
      expect(inputRefSpy.mock.lastCall?.[0]).toBe(inputB);
    });

    it('skips disabled radios when assigning inputRef', async () => {
      const groupInputRef: { current: HTMLInputElement | null } = { current: null };

      render(() => (
        <RadioGroup inputRef={groupInputRef}>
          <Radio.Root value="a" disabled data-testid="radio-a" />
          <Radio.Root value="b" data-testid="radio-b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const inputB = (screen.getByTestId('radio-b').nextElementSibling ??
        null) as HTMLInputElement | null;

      expect(groupInputRef.current).toBe(inputB);
    });

    it('detaches inputRef when a radio selected after mount unmounts', async () => {
      const groupInputRef: { current: HTMLInputElement | null } = { current: null };
      const [showSecond, setShowSecond] = createSignal(true);

      render(() => (
        <RadioGroup inputRef={groupInputRef}>
          <Radio.Root value="a" data-testid="radio-a" />
          <Show when={showSecond()}>
            <Radio.Root value="b" data-testid="radio-b" />
          </Show>
        </RadioGroup>
      ));
      await flushMicrotasks();

      const inputA = screen.getByTestId('radio-a').nextElementSibling as HTMLInputElement;
      const inputB = screen.getByTestId('radio-b').nextElementSibling as HTMLInputElement;

      expect(groupInputRef.current).toBe(inputA);

      fireEvent.click(screen.getByTestId('radio-b'));
      await flushMicrotasks();

      expect(groupInputRef.current).toBe(inputB);

      setShowSecond(false);
      await flushMicrotasks();

      expect(groupInputRef.current).toBe(null);
    });

    it('detaches inputRef when its current radio unmounts', async () => {
      const groupInputRef: { current: HTMLInputElement | null } = { current: null };
      const [showFirst, setShowFirst] = createSignal(true);

      render(() => (
        <RadioGroup inputRef={groupInputRef}>
          <Show when={showFirst()}>
            <Radio.Root value="a" data-testid="radio-a" />
          </Show>
          <Radio.Root value="b" data-testid="radio-b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const inputA = screen.getByTestId('radio-a').nextElementSibling as HTMLInputElement;

      expect(groupInputRef.current).toBe(inputA);

      setShowFirst(false);
      await flushMicrotasks();

      expect(groupInputRef.current).toBe(null);
    });

    it('transfers the current input when the object inputRef changes', async () => {
      const oldRef: { current: HTMLInputElement | null } = { current: null };
      const newRef: { current: HTMLInputElement | null } = { current: null };
      const [inputRef, setInputRef] = createSignal<
        { current: HTMLInputElement | null } | undefined
      >(oldRef);

      const { unmount } = render(() => (
        <RadioGroup defaultValue="b" inputRef={inputRef()}>
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const input = oldRef.current;
      expect(input).toHaveAttribute('value', 'b');

      setInputRef(newRef);
      await flushMicrotasks();

      expect(oldRef.current).toBe(null);
      expect(newRef.current).toBe(input);

      setInputRef(undefined);
      await flushMicrotasks();
      expect(newRef.current).toBe(null);

      setInputRef(newRef);
      await flushMicrotasks();
      expect(newRef.current).toBe(input);

      unmount();
      expect(newRef.current).toBe(null);
    });

    it.each([{ returnsCleanup: false }, { returnsCleanup: true }])(
      'detaches the previous callback inputRef when it changes (cleanup: $returnsCleanup)',
      async ({ returnsCleanup }) => {
        const cleanup = vi.fn();
        const oldRef = vi.fn((input: HTMLInputElement | null) =>
          input && returnsCleanup ? cleanup : undefined,
        );
        const newRef = vi.fn();
        // Wrapped in an object: a function passed to `createSignal` is a compute function.
        const [refs, setRefs] = createSignal<{
          inputRef: (input: HTMLInputElement | null) => unknown;
        }>({ inputRef: oldRef });

        render(() => (
          <RadioGroup
            defaultValue="a"
            inputRef={refs().inputRef as (input: HTMLInputElement | null) => void}
          >
            <Radio.Root value="a" />
          </RadioGroup>
        ));
        await flushMicrotasks();

        const input = oldRef.mock.lastCall?.[0];
        expect(input).toHaveAttribute('value', 'a');
        oldRef.mockClear();
        cleanup.mockClear();

        setRefs({ inputRef: newRef });
        await flushMicrotasks();

        expect(newRef).toHaveBeenLastCalledWith(input);
        expect(cleanup).toHaveBeenCalledTimes(returnsCleanup ? 1 : 0);
        expect(oldRef.mock.calls).toEqual(returnsCleanup ? [] : [[null]]);
      },
    );

    it('cleans up inputRef bindings when selecting, clearing, and unmounting', async () => {
      const bindings = new Set<{ input: HTMLInputElement }>();
      const inputRef = (input: HTMLInputElement | null) => {
        if (!input) {
          return undefined;
        }
        const binding = { input };
        bindings.add(binding);
        return () => {
          bindings.delete(binding);
        };
      };
      const [value, setValue] = createSignal<string | null>('a');

      const { unmount } = render(() => (
        <>
          <RadioGroup value={value()} onValueChange={setValue} inputRef={inputRef}>
            <Radio.Root value="a" data-testid="radio-a" />
            <Radio.Root value="b" data-testid="radio-b" />
          </RadioGroup>
          <button type="button" onClick={() => setValue(null)}>
            Clear
          </button>
        </>
      ));
      await flushMicrotasks();

      const inputA = screen.getByTestId('radio-a').nextElementSibling;
      const inputB = screen.getByTestId('radio-b').nextElementSibling;
      expect(Array.from(bindings, (binding) => binding.input)).toEqual([inputA]);

      fireEvent.click(screen.getByTestId('radio-b'));
      await flushMicrotasks();
      expect(Array.from(bindings, (binding) => binding.input)).toEqual([inputB]);

      fireEvent.click(screen.getByText('Clear'));
      await flushMicrotasks();
      expect(Array.from(bindings, (binding) => binding.input)).toEqual([inputA]);

      unmount();
      expect(bindings.size).toBe(0);
    });

    it('detaches inputRef when an initially disabled radio is enabled and then unmounted', async () => {
      const groupInputRef: { current: HTMLInputElement | null } = { current: null };
      const [disabled, setDisabled] = createSignal(true);
      const [mounted, setMounted] = createSignal(true);

      render(() => (
        <RadioGroup inputRef={groupInputRef}>
          <Show when={mounted()}>
            <Radio.Root value="a" disabled={disabled()} />
          </Show>
        </RadioGroup>
      ));
      await flushMicrotasks();
      expect(groupInputRef.current).toBe(null);

      setDisabled(false);
      await flushMicrotasks();
      expect(groupInputRef.current).toHaveAttribute('value', 'a');

      setMounted(false);
      await flushMicrotasks();
      expect(groupInputRef.current).toBe(null);
    });
  });

  it('should automatically select radio upon navigation', async () => {
    render(() => (
      <Field.Root>
        <RadioGroup>
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
        </RadioGroup>
      </Field.Root>
    ));
    await flushMicrotasks();

    const group = screen.getByRole('radiogroup');
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');

    a.focus();
    await flushMicrotasks();

    expect(group).not.toHaveAttribute('data-touched');
    expect(a).toHaveAttribute('aria-checked', 'false');

    fireEvent.keyDown(a, { key: 'ArrowDown' });
    await flushMicrotasks();

    expect(a).toHaveAttribute('aria-checked', 'false');

    expect(b).toHaveFocus();
    expect(b).toHaveAttribute('aria-checked', 'true');
    expect(group).toHaveAttribute('data-touched', '');
  });

  describe('should manage arrow key navigation', () => {
    it.each([
      { scenario: 'metaKey' },
      { scenario: 'ctrlKey' },
      { scenario: 'altKey' },
      { scenario: 'single' },
    ])('does not select on refocus after an ignored arrow ($scenario)', async ({ scenario }) => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();

      render(() => (
        <>
          <RadioGroup onValueChange={onValueChange}>
            <Radio.Root value="a" aria-label="A" />
            <Radio.Root value="b" aria-label="B" disabled={scenario === 'single'} />
          </RadioGroup>
          <button>Outside</button>
        </>
      ));
      await flushMicrotasks();

      const radio = screen.getByRole('radio', { name: 'A' });

      radio.focus();
      await flushMicrotasks();

      fireEvent.keyDown(radio, {
        key: 'ArrowDown',
        ...(scenario === 'single' ? {} : { [scenario]: true }),
      });
      await flushMicrotasks();

      expect(radio).toHaveFocus();
      expect(radio).toHaveAttribute('aria-checked', 'false');

      await user.tab();

      expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();

      await user.tab({ shift: true });
      await flushMicrotasks();

      expect(radio).toHaveFocus();
      expect(radio).toHaveAttribute('aria-checked', 'false');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('ltr', async () => {
      render(() => (
        <DirectionProvider direction={'ltr' as TextDirection}>
          <button data-testid="before" />
          <RadioGroup>
            <Radio.Root value="a" data-testid="a" />
            <Radio.Root value="b" data-testid="b" />
            <Radio.Root value="c" data-testid="c" />
          </RadioGroup>
          <button data-testid="after" />
        </DirectionProvider>
      ));
      await flushMicrotasks();

      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');
      const c = screen.getByTestId('c');

      a.focus();
      await flushMicrotasks();

      expect(a).toHaveFocus();

      fireEvent.keyDown(a, { key: 'ArrowDown' });
      await flushMicrotasks();
      expect(b).toHaveFocus();

      fireEvent.keyDown(b, { key: 'ArrowDown' });
      await flushMicrotasks();
      expect(c).toHaveFocus();

      // loops to the beginning
      fireEvent.keyDown(c, { key: 'ArrowDown' });
      await flushMicrotasks();
      expect(a).toHaveFocus();

      fireEvent.keyDown(a, { key: 'ArrowUp' });
      await flushMicrotasks();
      expect(c).toHaveFocus();

      fireEvent.keyDown(c, { key: 'ArrowUp' });
      await flushMicrotasks();
      expect(b).toHaveFocus();

      fireEvent.keyDown(b, { key: 'ArrowUp' });
      await flushMicrotasks();
      expect(a).toHaveFocus();

      fireEvent.keyDown(a, { key: 'ArrowLeft' });
      await flushMicrotasks();
      expect(c).toHaveFocus();

      fireEvent.keyDown(c, { key: 'ArrowRight' });
      await flushMicrotasks();
      expect(a).toHaveFocus();
    });

    it('skips disabled radios', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" disabled data-testid="b" />
          <Radio.Root value="c" data-testid="c" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const a = screen.getByTestId('a');
      const c = screen.getByTestId('c');

      a.focus();
      await flushMicrotasks();

      fireEvent.keyDown(a, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(c).toHaveFocus();

      fireEvent.keyDown(c, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(a).toHaveFocus();
    });

    it('moves focus normally when Shift is pressed', async () => {
      render(() => (
        <RadioGroup>
          <Radio.Root value="a" data-testid="a" />
          <Radio.Root value="b" data-testid="b" />
          <Radio.Root value="c" data-testid="c" />
        </RadioGroup>
      ));
      await flushMicrotasks();

      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');
      const c = screen.getByTestId('c');

      a.focus();
      await flushMicrotasks();
      expect(a).toHaveFocus();

      fireEvent.keyDown(a, { key: 'ArrowRight', shiftKey: true });
      await flushMicrotasks();
      expect(b).toHaveFocus();

      fireEvent.keyDown(b, { key: 'ArrowDown', shiftKey: true });
      await flushMicrotasks();
      expect(c).toHaveFocus();
    });
  });

  it('does not forward `value` prop', async () => {
    render(() => (
      <RadioGroup value="test" data-testid="radio-group">
        <Radio.Root value="" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('radio-group')).not.toHaveAttribute('value');
  });

  it('sets tabIndex=0 to the correct element initially', async () => {
    render(() => (
      <RadioGroup defaultValue="b">
        <Radio.Root value="a" data-testid="radio-a" />
        <Radio.Root value="b" data-testid="radio-b" />
      </RadioGroup>
    ));
    await flushMicrotasks();

    const radioA = screen.getByTestId('radio-a');
    const radioB = screen.getByTestId('radio-b');

    expect(radioA).not.toHaveAttribute('tabindex', '0');
    expect(radioB).toHaveAttribute('tabindex', '0');
  });

  describe('with native <label>', () => {
    it('associates explicitly', async () => {
      const changeSpy = vi.fn((newValue) => newValue);
      render(() => (
        <RadioGroup onValueChange={changeSpy}>
          <div>
            <label data-testid="label" for="RadioA">
              Apple
            </label>
            <Radio.Root value="apple" id="RadioA" />
          </div>

          <div>
            <label data-testid="label" for="RadioB">
              Banana
            </label>
            <Radio.Root value="banana" id="RadioB" />
          </div>
        </RadioGroup>
      ));
      await flushMicrotasks();

      const [label1, label2] = screen.getAllByTestId('label');

      fireEvent.click(label1);
      await flushMicrotasks();
      expect(changeSpy.mock.calls.length).toBe(1);
      expect(changeSpy.mock.results.at(-1)?.value).toBe('apple');

      fireEvent.click(label2);
      await flushMicrotasks();
      expect(changeSpy.mock.calls.length).toBe(2);
      expect(changeSpy.mock.results.at(-1)?.value).toBe('banana');
    });
  

    it('associates implicitly', async () => {
      const changeSpy = vi.fn((newValue) => newValue);
      await renderUpstream(() => (
        <RadioGroup onValueChange={changeSpy}>
          <label data-testid="label">
            <Radio.Root value="apple" />
            Apple
          </label>

          <label data-testid="label">
            <Radio.Root value="banana" />
            Banana
          </label>
        </RadioGroup>
      ));

      const [label1, label2] = screen.getAllByTestId('label');

      fireEvent.click(label1);
      expect(changeSpy.mock.calls.length).toBe(1);
      expect(changeSpy.mock.results.at(-1)?.value).toBe('apple');

      fireEvent.click(label2);
      expect(changeSpy.mock.calls.length).toBe(2);
      expect(changeSpy.mock.results.at(-1)?.value).toBe('banana');
    });
  
});

  describe('Field', () => {
    describe('[data-focused] without a blur event', () => {
      it('is removed when the focused group becomes disabled', async () => {
        const [disabled, setDisabled] = createSignal(false);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup data-testid="first" disabled={disabled()}>
              <Radio.Root value="a" data-testid="first-radio" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        screen.getByTestId('first-radio').focus();
        await flushMicrotasks();

        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setDisabled(true);
        await flushMicrotasks();

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is removed when the focused group unmounts', async () => {
        const [mounted, setMounted] = createSignal(true);
        render(() => (
          <Field.Root data-testid="field">
            <Show when={mounted()}>
              <RadioGroup data-testid="first">
                <Radio.Root value="a" data-testid="first-radio" />
              </RadioGroup>
            </Show>
          </Field.Root>
        ));
        await flushMicrotasks();

        screen.getByTestId('first-radio').focus();
        await flushMicrotasks();

        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setMounted(false);
        await flushMicrotasks();

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is kept when a previously focused radio unmounts after focus moves to a sibling', async () => {
        const [firstMounted, setFirstMounted] = createSignal(true);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Show when={firstMounted()}>
                <Radio.Root value="a" data-testid="first-radio" />
              </Show>
              <Radio.Root value="b" data-testid="second-radio" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        const first = screen.getByTestId('first-radio');
        const second = screen.getByTestId('second-radio');

        first.focus();
        await flushMicrotasks();
        second.focus();
        await flushMicrotasks();

        expect(second).toHaveFocus();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setFirstMounted(false);
        await flushMicrotasks();

        expect(second).toHaveFocus();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
      });

      it('is removed when the focused radio unmounts but its group remains', async () => {
        const [firstMounted, setFirstMounted] = createSignal(true);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Show when={firstMounted()}>
                <Radio.Root value="a" data-testid="first-radio" />
              </Show>
              <Radio.Root value="b" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        screen.getByTestId('first-radio').focus();
        await flushMicrotasks();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setFirstMounted(false);
        await flushMicrotasks();

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is not acquired when focus lands on a disabled radio', async () => {
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Radio.Root value="a" disabled data-testid="disabled-radio" />
              <Radio.Root value="b" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        screen.getByTestId('disabled-radio').focus();
        await flushMicrotasks();

        expect(screen.getByTestId('disabled-radio')).toHaveFocus();
        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is not reacquired when a radio disabled while focused is refocused', async () => {
        const [firstDisabled, setFirstDisabled] = createSignal(false);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Radio.Root value="a" disabled={firstDisabled()} data-testid="first-radio" />
              <Radio.Root value="b" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        const first = screen.getByTestId('first-radio');

        first.focus();
        await flushMicrotasks();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setFirstDisabled(true);
        await flushMicrotasks();
        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');

        first.blur();
        await flushMicrotasks();
        first.focus();
        await flushMicrotasks();

        expect(first).toHaveFocus();
        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is reacquired when a radio that kept focus while disabled is re-enabled', async () => {
        const [firstDisabled, setFirstDisabled] = createSignal(false);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Radio.Root value="a" disabled={firstDisabled()} data-testid="first-radio" />
              <Radio.Root value="b" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        const first = screen.getByTestId('first-radio');

        first.focus();
        await flushMicrotasks();

        setFirstDisabled(true);
        await flushMicrotasks();
        expect(first).toHaveFocus();
        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');

        setFirstDisabled(false);
        await flushMicrotasks();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
      });

      it('is not acquired when a radio inherits disabled from Field.Item', async () => {
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Field.Item disabled>
                <Radio.Root value="a" data-testid="disabled-radio" />
              </Field.Item>
              <Field.Item>
                <Radio.Root value="b" />
              </Field.Item>
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        screen.getByTestId('disabled-radio').focus();
        await flushMicrotasks();

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      });

      it('is reacquired when an arrow key moves focus from a disabled radio to an enabled sibling', async () => {
        const [firstDisabled, setFirstDisabled] = createSignal(false);
        render(() => (
          <Field.Root data-testid="field">
            <RadioGroup>
              <Radio.Root value="a" disabled={firstDisabled()} data-testid="first-radio" />
              <Radio.Root value="b" data-testid="second-radio" />
            </RadioGroup>
          </Field.Root>
        ));
        await flushMicrotasks();

        const first = screen.getByTestId('first-radio');
        const second = screen.getByTestId('second-radio');

        first.focus();
        await flushMicrotasks();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

        setFirstDisabled(true);
        await flushMicrotasks();
        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');

        fireEvent.keyDown(first, { key: 'ArrowDown' });
        await flushMicrotasks();

        expect(second).toHaveFocus();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
      });
    });

    it('passes the `name` prop to the radio input', async () => {
      render(() => (
        <Field.Root name="test" data-testid="field">
          <RadioGroup name="group">
            <Field.Item>
              <Radio.Root value="a" data-testid="item" />
            </Field.Item>
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const radio = screen.getByTestId('item');
      const input = radio.nextElementSibling as HTMLInputElement;

      expect(input).toHaveAttribute('name', 'test');
    });

    it('should receive disabled prop from Field.Root', async () => {
      render(() => (
        <Field.Root disabled>
          <RadioGroup>
            <Field.Item>
              <Radio.Root value="a" data-testid="radio" />
            </Field.Item>
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const radioGroup = screen.getByRole('radiogroup');
      const radio = screen.getByTestId('radio');

      expect(radioGroup).toHaveAttribute('aria-disabled', 'true');
      expect(radioGroup).toHaveAttribute('data-disabled');
      expect(radio).toHaveAttribute('aria-disabled', 'true');
      expect(radio).toHaveAttribute('data-disabled');
    });

    it('sets data-dirty and data-filled after selection', async () => {
      render(() => (
        <Field.Root>
          <RadioGroup>
            <Radio.Root value="a" data-testid="item" />
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const group = screen.getByRole('radiogroup');

      expect(group).not.toHaveAttribute('data-dirty');
      expect(group).not.toHaveAttribute('data-filled');

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      expect(group).toHaveAttribute('data-dirty', '');
      expect(group).toHaveAttribute('data-filled', '');
      expect(group).toHaveAttribute('data-touched', '');
    });

    it('revalidates when the controlled value changes externally', async () => {
      const validateSpy = vi.fn((value: unknown) => ((value as string) === 'b' ? 'error' : null));
      const [value, setValue] = createSignal('a');

      render(() => (
        <Field.Root validationMode="onChange" validate={validateSpy} name="choices">
          <RadioGroup value={value()} onValueChange={(nextValue) => setValue(nextValue as string)}>
            <Field.Item>
              <Radio.Root value="a" data-testid="radio" />
            </Field.Item>
            <Field.Item>
              <Radio.Root value="b" data-testid="radio" />
            </Field.Item>
          </RadioGroup>
        </Field.Root>
      ));
      await flushMicrotasks();

      const radioGroup = screen.getByRole('radiogroup');

      expect(radioGroup).not.toHaveAttribute('aria-invalid');
      const initialCallCount = validateSpy.mock.calls.length;

      setValue('b');
      await flushMicrotasks();
      await flushMicrotasks();

      expect(validateSpy.mock.calls.length).toBe(initialCallCount + 1);
      expect(validateSpy.mock.lastCall?.[0]).toBe('b');
      expect(radioGroup).toHaveAttribute('aria-invalid', 'true');
    });

    describe('prop: validationMode', () => {
      it('onBlur validates only when focus leaves the group', async () => {
        const validate = vi.fn((value) => (value === 'a' ? 'error' : null));

        render(() => (
          <>
            <Field.Root validationMode="onBlur" validate={validate}>
              <RadioGroup defaultValue="a">
                <Radio.Root value="a" data-testid="radio-a" />
                <Radio.Root value="b" data-testid="radio-b" />
              </RadioGroup>
            </Field.Root>
            <button type="button">Outside</button>
          </>
        ));
        await flushMicrotasks();

        const group = screen.getByRole('radiogroup');
        const radioA = screen.getByTestId('radio-a');
        const radioB = screen.getByTestId('radio-b');

        fireEvent.focusIn(radioA);
        fireEvent.focusOut(group, { relatedTarget: radioB });
        await flushMicrotasks();

        expect(validate).not.toHaveBeenCalled();

        fireEvent.focusOut(group, { relatedTarget: screen.getByText('Outside') });
        await flushMicrotasks();
        await flushMicrotasks();

        expect(validate).toHaveBeenCalledTimes(1);
        expect(validate.mock.calls[0][0]).toBe('a');
        expect(group).toHaveAttribute('aria-invalid', 'true');
      });
    

      it('onSubmit', async () => {
        const { user } = await renderUpstream(() => (
          <Form>
            <Field.Root
              validate={(val) => {
                if (val === 'a') {
                  return 'custom error a';
                }

                if (val === 'c') {
                  return 'custom error c';
                }
                return null;
              }}
            >
              <RadioGroup>
                <Radio.Root value="a" data-testid="item" />
                <Radio.Root value="b" data-testid="item" />
                <Radio.Root value="c" data-testid="item" />
              </RadioGroup>
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const radioGroup = screen.getByRole('radiogroup');
        const [radioA, radioB, radioC] = screen.getAllByTestId('item');
        expect(radioGroup).not.toHaveAttribute('aria-invalid');

        await user.click(radioA);
        expect(radioA).toHaveAttribute('data-checked', '');
        expect(radioGroup).not.toHaveAttribute('aria-invalid');

        await user.click(radioC);
        expect(radioC).toHaveAttribute('data-checked', '');
        expect(radioGroup).not.toHaveAttribute('aria-invalid');

        await user.click(screen.getByText('submit'));
        expect(radioGroup).toHaveAttribute('aria-invalid');

        await user.click(radioB);
        expect(radioB).toHaveAttribute('data-checked', '');
        expect(radioGroup).not.toHaveAttribute('aria-invalid');
      });
    
});
  

    describe('Field.Root', () => {
      it('should receive name prop from Field.Root', async () => {
        await renderUpstream(() => (
          <Field.Root name="field-radio">
            <RadioGroup value="a">
              <Field.Item>
                <Radio.Root value="a" data-testid="radio" />
              </Field.Item>
            </RadioGroup>
          </Field.Root>
        ));

        const radio = screen.getByTestId('radio');
        const input = radio.nextElementSibling as HTMLInputElement;

        expect(input).toHaveAttribute('name', 'field-radio');
      });
    });
  

    describe('Field.Label', () => {
      it('associates implicitly', async () => {
        const changeSpy = vi.fn((newValue) => newValue);
        await renderUpstream(() => (
          <Field.Root name="options">
            <RadioGroup onValueChange={changeSpy}>
              <Field.Item>
                <Field.Label data-testid="label">
                  <Radio.Root value="apple" />
                  Apple
                </Field.Label>
              </Field.Item>
              <Field.Item>
                <Field.Label data-testid="label">
                  <Radio.Root value="banana" />
                  Banana
                </Field.Label>
              </Field.Item>
            </RadioGroup>
          </Field.Root>
        ));

        const labels = screen.getAllByTestId('label');
        expect(labels.length).toBe(2);
        labels.forEach((label) => {
          expect(label).toHaveAttribute('for');
        });

        fireEvent.click(screen.getByText('Apple'));
        expect(changeSpy.mock.calls.length).toBe(1);
        expect(changeSpy.mock.results.at(-1)?.value).toBe('apple');
      });
    });
  

    describe('Field.Description', () => {
      it('links the group and individual radios', async () => {
        await renderUpstream(() => (
          <Field.Root name="apple">
            <RadioGroup defaultValue={[]} aria-describedby="external-description">
              <Field.Description data-testid="group-description">
                Group description
              </Field.Description>
              <Field.Item>
                <Field.Label>
                  <Radio.Root value="fuji-apple" aria-describedby="radio-description" />
                  Fuji
                </Field.Label>
              </Field.Item>
            </RadioGroup>
          </Field.Root>
        ));

        const groupDescription = screen.getByTestId('group-description');
        const groupDescriptionId = groupDescription.getAttribute('id');
        expect(groupDescriptionId).not.toBe(null);
        expect(screen.getByRole('radiogroup').getAttribute('aria-describedby')).toContain(
          groupDescriptionId,
        );
        expect(screen.getByRole('radio').getAttribute('aria-describedby')).toContain(
          groupDescriptionId,
        );
        expect(screen.getByRole('radio')).toHaveAttribute(
          'aria-describedby',
          `radio-description ${groupDescriptionId}`,
        );
        expect(screen.getByRole('radiogroup')).toHaveAttribute(
          'aria-describedby',
          `external-description ${groupDescriptionId}`,
        );
      });
    });
  

    
  
});

  describe('Form', () => {
    it('triggers native HTML validation on submit', async () => {
      render(() => (
        <Form data-testid="form">
          <Field.Root name="test" data-testid="field">
            <RadioGroup name="group" required>
              <Field.Item>
                <Radio.Root value="a" data-testid="item" />
              </Field.Item>
            </RadioGroup>
            <Field.Error match="valueMissing" data-testid="error">
              required
            </Field.Error>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      expect(screen.queryByTestId('error')).toBe(null);

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();
      await flushMicrotasks();

      const error = screen.getByTestId('error');
      expect(error).toHaveTextContent('required');
    });

    it('submits null to onFormSubmit when no radio is selected', async () => {
      const handleSubmit = vi.fn();

      render(() => (
        <Form data-testid="form" onFormSubmit={handleSubmit}>
          <Field.Root name="test">
            <RadioGroup name="group">
              <Radio.Root value="a" data-testid="item-a" />
              <Radio.Root value="b" data-testid="item-b" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();

      expect(handleSubmit.mock.calls.length).toBe(1);
      expect(handleSubmit.mock.calls[0][0]).toEqual({ test: null });
    });

    it('submits the selected value to onFormSubmit', async () => {
      const handleSubmit = vi.fn();

      render(() => (
        <Form data-testid="form" onFormSubmit={handleSubmit}>
          <Field.Root name="test">
            <RadioGroup name="group">
              <Radio.Root value="a" data-testid="item-a" />
              <Radio.Root value="b" data-testid="item-b" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('item-b'));
      await flushMicrotasks();

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();

      expect(handleSubmit.mock.calls.length).toBe(1);
      expect(handleSubmit.mock.calls[0][0]).toEqual({ test: 'b' });
    });

    it('excludes an initially disabled selected radio from onFormSubmit to match native form data', async () => {
      const handleSubmit = vi.fn();

      render(() => (
        <Form data-testid="form" onFormSubmit={handleSubmit}>
          <Field.Root name="test">
            <RadioGroup name="group" defaultValue="a">
              <Radio.Root value="a" disabled data-testid="item-a" />
              <Radio.Root value="b" data-testid="item-b" />
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();

      expect(handleSubmit.mock.calls[0][0]).toEqual({ test: null });
    });

    it('clears required validation when a value is selected', async () => {
      render(() => (
        <Form>
          <Field.Root name="test" data-testid="field">
            <RadioGroup name="group" required data-testid="group">
              <Radio.Root value="a" data-testid="item-a" />
              <Radio.Root value="b" data-testid="item-b" />
            </RadioGroup>
            <Field.Error match="valueMissing" data-testid="error">
              required
            </Field.Error>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      expect(screen.queryByTestId('error')).toBe(null);

      const group = screen.getByTestId('group');
      const radioA = screen.getByTestId('item-a');
      const radioB = screen.getByTestId('item-b');

      fireEvent.click(screen.getByText('Submit'));
      await flushMicrotasks();
      await flushMicrotasks();

      expect(screen.getByTestId('error')).toHaveTextContent('required');
      expect(group).toHaveAttribute('aria-invalid', 'true');
      expect(radioA).toHaveAttribute('aria-invalid', 'true');
      expect(radioB).toHaveAttribute('aria-invalid', 'true');

      fireEvent.click(radioB);
      await flushMicrotasks();
      await flushMicrotasks();

      expect(screen.queryByTestId('error')).toBe(null);
      expect(group).not.toHaveAttribute('aria-invalid', 'true');
      expect(radioA).not.toHaveAttribute('aria-invalid', 'true');
      expect(radioB).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('unblocks submission after every radio in the group unmounts', async () => {
      const handleSubmit = vi.fn();
      const [mounted, setMounted] = createSignal(true);

      render(() => (
        <Form data-testid="form" onFormSubmit={handleSubmit}>
          <Field.Root name="choice">
            <RadioGroup required>
              <Show when={mounted()}>
                <Radio.Root value="a" />
              </Show>
            </RadioGroup>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));
      await flushMicrotasks();

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();
      expect(handleSubmit).not.toHaveBeenCalled();

      setMounted(false);
      await flushMicrotasks();

      fireEvent.submit(screen.getByTestId('form'));
      await flushMicrotasks();

      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ choice: null });
    });
  });

  describeConformance(
    (props) => <RadioGroup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  

  it.skipIf(isJSDOM)(
    'should return null when no radio is selected (matching native behavior)',
    async () => {
      await renderUpstream(() => (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            expect(formData.get('test-group')).toBe(null);
          }}
        >
          <RadioGroup name="test-group">
            <Radio.Root value="option-a" />
            <Radio.Root value="option-b" />
          </RadioGroup>
          <button type="submit">Submit</button>
        </form>
      ));

      const submitButton = screen.getByRole('button');
      submitButton.click();
    },
  );

  it.skipIf(isJSDOM)('should return null in form data when no radio is selected', async () => {
    await renderUpstream(() => (
      <form data-testid="form">
        <RadioGroup name="group">
          <Radio.Root value="a" />
          <Radio.Root value="b" />
          <Radio.Root value="c" />
        </RadioGroup>
      </form>
    ));

    const form = screen.getByTestId('form') as HTMLFormElement;
    const formData = new FormData(form);
    expect(formData.get('group')).toBe(null);
  });

  it.skipIf(isJSDOM)('should include selected radio value in form data', async () => {
    await renderUpstream(() => (
      <form data-testid="form">
        <RadioGroup name="group">
          <Radio.Root value="a" data-testid="radio-a" />
          <Radio.Root value="b" />
          <Radio.Root value="c" />
        </RadioGroup>
      </form>
    ));

    const radio = screen.getByTestId('radio-a');
    const form = screen.getByTestId('form') as HTMLFormElement;

    await act(async () => {
      radio.click();
    });

    const formData = new FormData(form);
    expect(formData.get('group')).toBe('a');
  });

  describe('style hooks', () => {
    it('should apply data-checked and data-unchecked to radio root and indicator', async () => {
      await renderUpstream(() => (
        <RadioGroup>
          <Radio.Root value="a" data-testid="a">
            <Radio.Indicator keepMounted data-testid="indicator-a" />
          </Radio.Root>
          <Radio.Root value="b" data-testid="b">
            <Radio.Indicator keepMounted data-testid="indicator-b" />
          </Radio.Root>
        </RadioGroup>
      ));

      const a = screen.getByTestId('a');
      const b = screen.getByTestId('b');
      const indicatorA = screen.getByTestId('indicator-a');
      const indicatorB = screen.getByTestId('indicator-b');

      expect(a).toHaveAttribute('data-unchecked', '');
      expect(indicatorA).toHaveAttribute('data-unchecked', '');

      expect(b).toHaveAttribute('data-unchecked', '');
      expect(indicatorB).toHaveAttribute('data-unchecked', '');

      fireEvent.click(a);

      expect(a).toHaveAttribute('data-checked', '');
      expect(indicatorA).toHaveAttribute('data-checked', '');

      expect(b).toHaveAttribute('data-unchecked', '');
      expect(indicatorB).toHaveAttribute('data-unchecked', '');

      fireEvent.click(b);

      expect(a).toHaveAttribute('data-unchecked', '');
      expect(indicatorA).toHaveAttribute('data-unchecked', '');

      expect(b).toHaveAttribute('data-checked', '');
      expect(indicatorB).toHaveAttribute('data-checked', '');

      fireEvent.click(a);

      expect(a).toHaveAttribute('data-checked', '');
      expect(indicatorA).toHaveAttribute('data-checked', '');

      expect(b).toHaveAttribute('data-unchecked', '');
      expect(indicatorB).toHaveAttribute('data-unchecked', '');
    });
  });

  

  

  

  

  
});
