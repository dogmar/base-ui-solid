import { vi, describe, it, expect } from 'vitest';
import { Checkbox } from '@base-ui/solid/checkbox';
import { CheckboxGroup } from '@base-ui/solid/checkbox-group';
import { Radio } from '@base-ui/solid/radio';
import { RadioGroup } from '@base-ui/solid/radio-group';
import { createRenderer, describeConformance } from '#test-utils';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import type { HTMLProps } from '../../internals/types';
import { Field } from '../index';

describe('<Field.Item />', () => {
  it('renders a div', () => {
    render(() => (
      <Field.Root>
        <Field.Item data-testid="item" />
      </Field.Root>
    ));

    expect(screen.getByTestId('item').tagName).toBe('DIV');
  });

  it('applies [data-disabled] when disabled', () => {
    render(() => (
      <Field.Root>
        <Field.Item data-testid="item" disabled />
      </Field.Root>
    ));

    expect(screen.getByTestId('item')).toHaveAttribute('data-disabled', '');
  });

  it('inherits the disabled state from Field.Root', () => {
    render(() => (
      <Field.Root disabled>
        <Field.Item data-testid="item" />
      </Field.Root>
    ));

    expect(screen.getByTestId('item')).toHaveAttribute('data-disabled', '');
  });

  it('propagates its disabled state to nested label and description', () => {
    render(() => (
      <Field.Root>
        <Field.Item disabled>
          <Field.Label data-testid="label">Label</Field.Label>
          <Field.Description data-testid="description">Description</Field.Description>
        </Field.Item>
      </Field.Root>
    ));

    expect(screen.getByTestId('label')).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('description')).toHaveAttribute('data-disabled', '');
  });

  it('scopes label association to controls within the item', () => {
    render(() => (
      <Field.Root>
        <Field.Control id="outer-control" />
        <Field.Item>
          <Field.Label data-testid="item-label">Item label</Field.Label>
        </Field.Item>
      </Field.Root>
    ));

    flush();
    // The item has its own labelable scope, so its label must not adopt the
    // outer control's id.
    expect(screen.getByTestId('item-label')).not.toHaveAttribute('for', 'outer-control');
  });

  describeConformance(
    (props) => <Field.Item {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Field.Root>{node()}</Field.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  describe('prop: disabled', () => {
    it('reflects disabled state on the item', async () => {
      const renderItem = vi.fn();
      function renderFieldItem(props: HTMLProps<HTMLDivElement>, state: Field.Item.State) {
        renderItem(state);
        return <div {...props} />;
      }

      await renderUpstream(() => (
        <Field.Root>
          <Field.Item disabled data-testid="item" render={renderFieldItem} />
        </Field.Root>
      ));

      expect(screen.getByTestId('item')).toHaveAttribute('data-disabled');
      expect(renderItem.mock.lastCall?.[0].disabled).toBe(true);
    });

    it('disables a wrapped checkbox', async () => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Field.Root name="apple">
          <CheckboxGroup defaultValue={[]} onValueChange={onValueChange}>
            <Field.Item disabled>
              <Checkbox.Root value="fuji-apple" />
            </Field.Item>
            <Field.Item>
              <Checkbox.Root value="gala-apple" />
            </Field.Item>
          </CheckboxGroup>
        </Field.Root>
      ));
      const [checkbox1, checkbox2] = screen.getAllByRole('checkbox');
      await user.click(checkbox1);
      expect(onValueChange.mock.calls.length).toBe(0);
      await user.click(checkbox2);
      expect(onValueChange.mock.calls.length).toBe(1);
    });

    it('disables a wrapped radio', async () => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Field.Root name="apple">
          <RadioGroup defaultValue="" onValueChange={onValueChange}>
            <Field.Item disabled>
              <Radio.Root value="fuji-apple" />
            </Field.Item>
            <Field.Item>
              <Radio.Root value="gala-apple" />
            </Field.Item>
          </RadioGroup>
        </Field.Root>
      ));
      const [radio1, radio2] = screen.getAllByRole('radio');
      await user.click(radio1);
      expect(onValueChange.mock.calls.length).toBe(0);
      await user.click(radio2);
      expect(onValueChange.mock.calls.length).toBe(1);
    });
  });

  it('associates a Field.Item label with a parent checkbox', async () => {
    const { user } = await renderUpstream(() => (
      <Field.Root>
        <CheckboxGroup allValues={['a', 'b']}>
          <Field.Item>
            <Field.Label>
              <Checkbox.Root parent data-testid="parent" />
              Toggle all
            </Field.Label>
          </Field.Item>
          <Checkbox.Root value="a" data-testid="a" />
          <Checkbox.Root value="b" data-testid="b" />
        </CheckboxGroup>
      </Field.Root>
    ));

    const label = screen.getByText('Toggle all').closest('label') as HTMLLabelElement;
    const parent = screen.getByTestId('parent');

    expect(label).toHaveAttribute('for');
    expect(label.control).toHaveAttribute('type', 'checkbox');
    await user.click(screen.getByText('Toggle all'));
    expect(parent).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true');
  });
});
