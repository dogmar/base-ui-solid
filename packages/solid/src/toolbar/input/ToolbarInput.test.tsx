import { renderWithProps, createRenderer, isJSDOM, describeConformance } from '#test-utils';
import { NumberField } from '@base-ui/solid/number-field';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import { expect, vi, describe, it } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import type { Orientation } from '../../internals/types';
import { ARROW_UP, ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT } from '../../internals/composite/composite';
import { Toolbar } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<Toolbar.Input />', () => {
  const { render: renderUpstream } = createRenderer();
  describe('ARIA attributes', () => {
    it('renders a textbox', async () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Input data-testid="input" />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('input')).toBe(screen.getByRole('textbox'));
    });

    it('exposes the toolbar orientation as a data attribute', async () => {
      render(() => (
        <Toolbar.Root orientation="vertical">
          <Toolbar.Input />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('data-orientation', 'vertical');
      expect(input).toHaveAttribute('data-focusable');
    });
  });

  describe('prop: render', () => {
    it('renders via the render prop', async () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Input render={(props) => <input {...props} data-testid="rendered" />} />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('rendered')).toBe(screen.getByRole('textbox'));
    });
  });

  describe('prop: disabled', () => {
    it('applies aria-disabled and data attributes without the disabled attribute', async () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Input disabled />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('textbox');
      expect(input).not.toHaveAttribute('disabled');
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('aria-disabled', 'true');
    });

    it('prevents click default actions while disabled', async () => {
      const [disabled, setDisabled] = createSignal(true);
      render(() => (
        <Toolbar.Root>
          <Toolbar.Input type="checkbox" disabled={disabled()} />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('checkbox');

      await userEvent.click(input);
      await flushMicrotasks();
      expect(input).not.toBeChecked();

      setDisabled(false);
      await flushMicrotasks();

      await userEvent.click(input);
      await flushMicrotasks();
      expect(input).toBeChecked();
    });
  });

  describe('keyboard navigation', () => {
    describe.each(
      (
        [
          ['horizontal', ARROW_RIGHT, ARROW_LEFT],
          ['vertical', ARROW_DOWN, ARROW_UP],
        ] as const
      ).map((entry) => ({ entry })),
    )('entry=$entry', ({ entry }) => {
      const [orientation, nextKey, prevKey] = entry;

      it(`orientation: ${orientation}`, async () => {
        render(() => (
          <Toolbar.Root orientation={orientation as Orientation}>
            <Toolbar.Button />
            <Toolbar.Input value="abcd" />
            <Toolbar.Button />
          </Toolbar.Root>
        ));
        await flushMicrotasks();
        await flushMicrotasks();

        const input = screen.getByRole('textbox') as HTMLInputElement;
        const [button1, button2] = screen.getAllByRole('button');

        button1.focus();
        await flushMicrotasks();
        expect(button1).toHaveFocus();

        fireEvent.keyDown(button1, { key: nextKey });
        await flushMicrotasks();
        expect(input).toHaveFocus();

        // Moving focus into the input selects its text.
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe(4);

        // With a selection present, arrow keys stay within the input.
        fireEvent.keyDown(input, { key: nextKey });
        await flushMicrotasks();
        expect(input).toHaveFocus();

        // With the caret at the end, the next key moves focus out.
        input.setSelectionRange(input.value.length, input.value.length);
        fireEvent.keyDown(input, { key: nextKey });
        await flushMicrotasks();
        expect(button2).toHaveFocus();

        fireEvent.keyDown(button2, { key: prevKey });
        await flushMicrotasks();
        expect(input).toHaveFocus();

        // With the caret at the start, the previous key moves focus out.
        input.setSelectionRange(0, 0);
        fireEvent.keyDown(input, { key: prevKey });
        await flushMicrotasks();
        expect(button1).toHaveFocus();
      });
    });

    it('respects a caret in the middle of the text', async () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button />
          <Toolbar.Input value="abcd" />
          <Toolbar.Button />
        </Toolbar.Root>
      ));
      await flushMicrotasks();
      await flushMicrotasks();

      const input = screen.getByRole('textbox') as HTMLInputElement;
      const [, button2] = screen.getAllByRole('button');

      input.focus();
      await flushMicrotasks();
      expect(input).toHaveFocus();

      input.setSelectionRange(2, 2);
      fireEvent.keyDown(input, { key: ARROW_RIGHT });
      await flushMicrotasks();
      expect(input).toHaveFocus();

      fireEvent.keyDown(input, { key: ARROW_LEFT });
      await flushMicrotasks();
      expect(input).toHaveFocus();

      // Shift+Arrow makes a selection and never moves focus.
      input.setSelectionRange(input.value.length, input.value.length);
      fireEvent.keyDown(input, { key: ARROW_RIGHT, shiftKey: true });
      await flushMicrotasks();
      expect(input).toHaveFocus();

      fireEvent.keyDown(input, { key: ARROW_RIGHT });
      await flushMicrotasks();
      expect(button2).toHaveFocus();
    });

    it.skipIf(isJSDOM).each([
      ['ltr', ARROW_RIGHT, ARROW_LEFT],
      ['rtl', ARROW_LEFT, ARROW_RIGHT],
    ] as const)(
      'respects caret and selection boundaries in horizontal %s toolbars',
      async (direction, nextKey, previousKey) => {
        const { user } = await renderUpstream(() => (
          <DirectionProvider direction={direction}>
            <Toolbar.Root orientation="horizontal">
              <Toolbar.Button data-testid="before" />
              <Toolbar.Input defaultValue="abcd" />
              <Toolbar.Button data-testid="after" />
            </Toolbar.Root>
          </DirectionProvider>
        ));
        const input = screen.getByRole('textbox') as HTMLInputElement;
        const before = screen.getByTestId('before');
        const after = screen.getByTestId('after');

        await user.keyboard('[Tab]');
        await user.keyboard(`[${nextKey}]`);
        expect(input).toHaveFocus();

        input.setSelectionRange(1, 3);
        await user.keyboard(`[${nextKey}]`);
        expect(input).toHaveFocus();

        input.setSelectionRange(2, 2);
        await user.keyboard(`[ShiftLeft>][${nextKey}][/ShiftLeft]`);
        expect(input).toHaveFocus();

        const nextBoundary =
          direction === 'rtl' || nextKey === ARROW_RIGHT ? input.value.length : 0;
        input.setSelectionRange(nextBoundary, nextBoundary);
        await user.keyboard(`[${nextKey}]`);
        expect(after).toHaveFocus();

        await user.keyboard(`[${previousKey}]`);
        expect(input).toHaveFocus();
        const previousBoundary =
          direction === 'rtl' || previousKey === ARROW_LEFT ? 0 : input.value.length;
        input.setSelectionRange(previousBoundary, previousBoundary);
        await user.keyboard(`[${previousKey}]`);
        expect(before).toHaveFocus();
      },
    );
  });

  describe('rendering a callback ref', () => {
    it('attaches the ref to the input element', async () => {
      const refSpy = vi.fn();
      render(() => (
        <Toolbar.Root>
          <Toolbar.Input ref={refSpy} data-testid="input" />
        </Toolbar.Root>
      ));
      await flushMicrotasks();

      expect(refSpy).toHaveBeenCalledWith(screen.getByTestId('input'));
    });
  });

  describeConformance(
    (props) => <Toolbar.Input {...props} />,
    () => ({
      refInstanceof: window.HTMLInputElement,
      testRenderPropWith: 'input',
      render: (node) => {
        return render(() => <Toolbar.Root>{node()}</Toolbar.Root>);
      },
    }),
  );

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('keyboard navigation', () => {
      it.each<{ orientation: Orientation; nextKey: string; prevKey: string }>([
        { orientation: 'horizontal', nextKey: ARROW_RIGHT, prevKey: ARROW_LEFT },
        { orientation: 'vertical', nextKey: ARROW_DOWN, prevKey: ARROW_UP },
      ])('orientation: $orientation', async ({ orientation, nextKey, prevKey }) => {
        const { user } = await renderUpstream(() => (
          <Toolbar.Root orientation={orientation}>
            <Toolbar.Button />
            <Toolbar.Input defaultValue="abcd" />
            <Toolbar.Button />
          </Toolbar.Root>
        ));
        const input = screen.getByRole('textbox') as HTMLInputElement;
        const [button1, button2] = screen.getAllByRole('button');

        await user.keyboard('[Tab]');
        expect(button1).toHaveFocus();

        await user.keyboard(`[${nextKey}]`);
        expect(input).toHaveFocus();

        // Firefox doesn't support document.getSelection() in inputs
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe(4);

        await user.keyboard(`[${ARROW_RIGHT}]`);
        await user.keyboard(`[${nextKey}]`);

        expect(button2).toHaveFocus();

        await user.keyboard(`[${prevKey}]`);
        expect(input).toHaveFocus();

        await user.keyboard(`[${ARROW_LEFT}]`);
        await user.keyboard(`[${prevKey}]`);

        expect(button1).toHaveFocus();
      });
    });

    describe('disabled', () => {
      it('does not trap keyboard focus when disabled', async () => {
        const { user } = await renderUpstream(() => (
          <div>
            <Toolbar.Root>
              <Toolbar.Button data-testid="button" />
              <Toolbar.Input defaultValue="abcd" disabled />
            </Toolbar.Root>
            <button type="button" data-testid="after">
              after
            </button>
          </div>
        ));

        const button = screen.getByTestId('button');
        const input = screen.getByRole('textbox');
        const after = screen.getByTestId('after');

        await user.keyboard('[Tab]');
        expect(button).toHaveFocus();

        await user.keyboard(`[${ARROW_RIGHT}]`);
        expect(input).toHaveFocus();

        // Tab must leave the toolbar instead of being trapped on the disabled input
        await user.keyboard('[Tab]');
        expect(after).toHaveFocus();

        await user.keyboard('[ShiftLeft>][Tab][/ShiftLeft]');
        expect(input).toHaveFocus();
      });

      it('does not block vertical roving focus when disabled', async () => {
        const { user } = await renderUpstream(() => (
          <Toolbar.Root orientation="vertical">
            <Toolbar.Button data-testid="button1" />
            <Toolbar.Input defaultValue="abcd" disabled />
            <Toolbar.Button data-testid="button2" />
          </Toolbar.Root>
        ));

        const input = screen.getByRole('textbox');
        const button1 = screen.getByTestId('button1');
        const button2 = screen.getByTestId('button2');

        await user.keyboard('[Tab]');
        expect(button1).toHaveFocus();

        await user.keyboard(`[${ARROW_DOWN}]`);
        expect(input).toHaveFocus();

        // ArrowDown must move roving focus past the disabled input
        await user.keyboard(`[${ARROW_DOWN}]`);
        expect(button2).toHaveFocus();

        await user.keyboard(`[${ARROW_UP}]`);
        expect(input).toHaveFocus();

        await user.keyboard(`[${ARROW_UP}]`);
        expect(button1).toHaveFocus();
      });
    });
  });

  describe('pointer interactions', () => {
    it('does not steal focus while disabled and becomes pointer-focusable when enabled', async () => {
      function TestInput(props: { disabled: boolean }) {
        return (
          <Toolbar.Root>
            <Toolbar.Button data-testid="button" />
            <Toolbar.Input data-testid="input" disabled={props.disabled} />
          </Toolbar.Root>
        );
      }

      const { setProps, user } = await renderWithProps(renderUpstream, TestInput, {
        disabled: true,
      });
      const button = screen.getByTestId('button');
      const input = screen.getByTestId('input');

      await user.keyboard('[Tab]');
      expect(button).toHaveFocus();

      await user.click(input);
      expect(button).toHaveFocus();

      await setProps({ disabled: false });
      await user.click(input);
      expect(input).toHaveFocus();
    });
  });

  describe('rendering NumberField', () => {
    it('renders NumberField.Input', async () => {
      await renderUpstream(() => (
        <Toolbar.Root>
          <NumberField.Root>
            <NumberField.Group>
              <Toolbar.Input
                render={(props) => <NumberField.Input {...(props as NumberField.Input.Props)} />}
              />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ));

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-roledescription', 'Number field');
    });

    it('handles interactions', async () => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Toolbar.Root>
          <NumberField.Root min={1} max={10} defaultValue={5} onValueChange={onValueChange}>
            <NumberField.Group>
              <NumberField.Decrement />
              <Toolbar.Input
                render={(props) => <NumberField.Input {...(props as NumberField.Input.Props)} />}
              />
              <NumberField.Increment />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ));

      const input = screen.getByRole('textbox');

      await user.keyboard('[Tab]');
      expect(input).toHaveAttribute('tabindex', '0');
      expect(input).toHaveFocus();

      await user.keyboard(`[${ARROW_UP}]`);
      expect(onValueChange.mock.calls.length).toBe(1);
      expect(onValueChange.mock.calls[0][0]).toBe(6);

      await user.keyboard(`[${ARROW_DOWN}]`);
      expect(onValueChange.mock.calls.length).toBe(2);
      expect(onValueChange.mock.calls[1][0]).toBe(5);
    });

    it('disabled state', async () => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Toolbar.Root>
          <NumberField.Root min={1} max={10} defaultValue={5} onValueChange={onValueChange}>
            <NumberField.Group>
              <NumberField.Decrement />
              <Toolbar.Input
                disabled
                render={(props) => <NumberField.Input {...(props as NumberField.Input.Props)} />}
              />
              <NumberField.Increment />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ));

      const input = screen.getByRole('textbox');

      expect(input).not.toHaveAttribute('disabled');
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('aria-disabled', 'true');

      await user.keyboard('[Tab]');
      expect(input).toHaveAttribute('tabindex', '0');
      expect(input).toHaveFocus();

      await user.keyboard(`[${ARROW_UP}]`);
      await user.keyboard(`[${ARROW_DOWN}]`);
      expect(onValueChange.mock.calls.length).toBe(0);
    });
  });
});
