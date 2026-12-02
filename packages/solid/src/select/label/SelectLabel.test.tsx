import { createRenderer , describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Select.Label />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('labels the trigger', async () => {
    render(() => (
      <Select.Root>
        <Select.Label data-testid="label">Font</Select.Label>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
      </Select.Root>
    ));
    await flushMicrotasks();

    const label = screen.getByTestId('label');
    const trigger = screen.getByTestId('trigger');

    expect(label).toHaveTextContent('Font');
    expect(trigger).toHaveAttribute('aria-labelledby', label.id);
  });

  it('focuses the trigger when the label is clicked', async () => {
    const user = userEvent.setup();
    render(() => (
      <Select.Root>
        <Select.Label data-testid="label">Font</Select.Label>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
      </Select.Root>
    ));
    await flushMicrotasks();

    await user.click(screen.getByTestId('label'));
    await flushMicrotasks();

    expect(screen.getByTestId('trigger')).toHaveFocus();
  });

  describeConformance(
    (props) => <Select.Label {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Select.Root>
            {node()}
            <Select.Trigger />
            <Select.Portal>
              <Select.Positioner />
            </Select.Portal>
          </Select.Root>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  describe('prop: render', () => {
    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/select/label/SelectLabel.test.tsx.
    // This label intentionally omits the component id prop. React can inspect an id on its
    // JSX render element; Solid cannot inspect a render callback. Keep this case for upstream
    // comparisons and revisit if Solid adds an explicit label-id override.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('labels the trigger with the id of the render element', async () => {
      await renderUpstream(() => (
        <Select.Root>
          <Select.Label render="div" id="custom">
            Fruit
          </Select.Label>
          <Select.Trigger />
        </Select.Root>
      ));

      expect(screen.getByText('Fruit')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-labelledby', 'custom');
    });
  

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/select/label/SelectLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Select.Root>
          <Select.Label render="div" id={undefined}>
            Fruit
          </Select.Label>
          <Select.Trigger />
        </Select.Root>
      ));

      expect(screen.getByText('Fruit')).not.toHaveAttribute('id');
      expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-labelledby');
    });
  
});

  
});
