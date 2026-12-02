import { isJSDOM , createRenderer , describeConformance } from '#test-utils';
import { waitFor , fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Select } from '..';
import { Field } from '../../field';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestSelect(props: {
  rootProps?: Select.Root.Props<string> | undefined;
  triggerProps?: Select.Trigger.Props | undefined;
}): JSX.Element {
  return (
    <Select.Root {...(props.rootProps ?? {})}>
      <Select.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="a">a</Select.Item>
            <Select.Item value="b">b</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

describe('<Select.Trigger />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('ARIA wiring', () => {
    it('renders a combobox button with listbox popup semantics', async () => {
      render(() => <TestSelect />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger.tagName).toBe('BUTTON');
      expect(trigger).toHaveAttribute('role', 'combobox');
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('references the listbox with aria-controls while open', async () => {
      render(() => <TestSelect />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('aria-controls');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const listbox = screen.getByRole('listbox');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger).toHaveAttribute('aria-controls', listbox.id);
    });

    it('sets aria-required and aria-readonly from the root', async () => {
      render(() => <TestSelect rootProps={{ required: true, readOnly: true }} />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('aria-required', 'true');
      expect(trigger).toHaveAttribute('aria-readonly', 'true');
    });
  });

  describe('state attributes', () => {
    it('has data-popup-open and data-pressed while open', async () => {
      render(() => <TestSelect />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-popup-open');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-popup-open', '');
      expect(trigger).toHaveAttribute('data-pressed', '');
    });

    it('has data-placeholder until a value is selected', async () => {
      render(() => <TestSelect />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('data-placeholder', '');
    });

    it('does not have data-placeholder when a value is selected', async () => {
      render(() => <TestSelect rootProps={{ defaultValue: 'a' }} />);
      await flushMicrotasks();

      expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-placeholder');
    });

    it('exposes the popup side once positioned', async () => {
      render(() => <TestSelect />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-popup-side', 'bottom');
    });
  });

  describe('prop: disabled', () => {
    it('disables the button', async () => {
      render(() => <TestSelect triggerProps={{ disabled: true }} />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toBeDisabled();
      expect(trigger).toHaveAttribute('data-disabled', '');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('prop: id', () => {
    it('uses the explicit id over the generated one', async () => {
      render(() => <TestSelect triggerProps={{ id: 'my-trigger' }} />);
      expect(screen.getByTestId('trigger').id).toBe('my-trigger');
    });
  });

  describe('label association', () => {
    it('is labelled by Select.Label via aria-labelledby', async () => {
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

      expect(label.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-labelledby', label.id);
    });

    it('is labelled by Field.Label when inside a field', async () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="label">Font</Field.Label>
          <TestSelect />
        </Field.Root>
      ));
      await flushMicrotasks();

      const label = screen.getByTestId('label');
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('aria-labelledby', label.id);
    });
  });

  describeConformance(
    (props) => <Select.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      button: true,
      render(node) {
        return render(() => <Select.Root open>{node()}</Select.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('throws a descriptive error when rendered outside <Select.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(renderUpstream(() => <Select.Trigger />)).rejects.toThrow(
        'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('disabled state', () => {
    it('is removed from the tab order when disabled and not rendered as a button', async () => {
      await renderUpstream(() => (
        <Select.Root disabled>
          <Select.Trigger data-testid="trigger" nativeButton={false} render="div">
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      expect(screen.getByTestId('trigger')).toHaveAttribute('tabindex', '-1');
    });
  

    it('cannot be focused when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultValue="b">
          <Select.Trigger data-testid="trigger" disabled>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('data-disabled');

      await user.keyboard('[Tab]');

      expect(trigger).not.toHaveFocus();
    });
  

    it('does not toggle the popup when disabled', async () => {
      const handleOpenChange = vi.fn();
      await renderUpstream(() => (
        <Select.Root defaultValue="b" onOpenChange={handleOpenChange}>
          <Select.Trigger data-testid="trigger" disabled>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
      expect(handleOpenChange.mock.calls.length).toBe(0);
    });
  
});

  

  

  describe('placeholder state', () => {
    it('should have the data-placeholder attribute when provided `null` value', async () => {
      await renderUpstream(() => (
        <Select.Root value={null}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>

          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      const value = screen.getByTestId('value');

      expect(trigger).toHaveAttribute('data-placeholder');
      expect(value).toHaveAttribute('data-placeholder');
    });
  

    it('should have the data-placeholder attribute when provided custom property with `itemToStringValue`', async () => {
      const shippingMethods = [
        { id: '', name: 'Default' },
        { id: 'standard', name: 'Standard' },
        { id: 'express', name: 'Express' },
        { id: 'overnight', name: 'Overnight' },
      ];

      await renderUpstream(() => (
        <Select.Root
          defaultValue={shippingMethods[0]}
          itemToStringValue={(item) => item.id}
          itemToStringLabel={(item) => item.name}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      const value = screen.getByTestId('value');

      expect(trigger).toHaveAttribute('data-placeholder');
      expect(value).toHaveAttribute('data-placeholder');
      expect(value.textContent).toBe('Default');
    });
  

    it('should have the data-placeholder attribute when provided { value: null }', async () => {
      const fonts = [{ label: 'Select font', value: null }];

      await renderUpstream(() => (
        <Select.Root items={fonts}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      const value = screen.getByTestId('value');

      expect(trigger).toHaveAttribute('data-placeholder');
      expect(value).toHaveAttribute('data-placeholder');
      expect(value.textContent).toBe('Select font');
    });
  

    it('should not have the data-placeholder attribute when provided a value', async () => {
      await renderUpstream(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      const value = screen.getByTestId('value');

      expect(trigger).not.toHaveAttribute('data-placeholder');
      expect(value).not.toHaveAttribute('data-placeholder');
    });
  

    it('should not have the data-placeholder attribute when multiple mode has a default value', async () => {
      await renderUpstream(() => (
        <Select.Root multiple defaultValue={['a']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      const value = screen.getByTestId('value');

      expect(trigger).not.toHaveAttribute('data-placeholder');
      expect(value).not.toHaveAttribute('data-placeholder');
    });
  
});

  

  

  

  

  describe('style hooks', () => {
    it.skipIf(isJSDOM)('sets data-popup-side to the current popup side', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">Trigger</Select.Trigger>
          <Select.Portal>
            <Select.Positioner side="right" alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="apple">apple</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).not.toHaveAttribute('data-popup-side');

      await user.click(trigger);

      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBe(null));
      expect(trigger).toHaveAttribute('data-popup-side', 'right');

      await user.click(document.body);

      await waitFor(() => expect(screen.queryByRole('listbox')).toBe(null));
      expect(trigger).not.toHaveAttribute('data-popup-side');
    });
  

    it.skipIf(isJSDOM)(
      'sets data-popup-side to the resolved side when alignItemWithTrigger is active',
      async () => {
        const { user } = await renderUpstream(() => (
          <div style={{ 'padding-top': '100px', 'padding-left': '10px' }}>
            <Select.Root defaultValue="apple">
              <Select.Trigger data-testid="trigger" style={{ width: '120px', height: '36px' }}>
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner data-testid="positioner">
                  <Select.Popup style={{ 'max-height': 'none' }}>
                    <Select.Item value="apple">apple</Select.Item>
                    <Select.Item value="orange">orange</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        ));

        const trigger = screen.getByTestId('trigger');

        await user.click(trigger);

        await waitFor(() => {
          expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', 'none');
        });
        await waitFor(() => {
          expect(trigger).toHaveAttribute('data-popup-side', 'bottom');
        });
      },
    );
  

    it('should have the data-popup-open and data-pressed attributes when open', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger />
        </Select.Root>
      ));

      const trigger = screen.getByRole('combobox');

      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute('data-popup-open');
      });
      expect(trigger).toHaveAttribute('data-pressed');
    });
  
});

  

  

  describe('prop: required', () => {
    it('sets aria-required attribute when required', async () => {
      await renderUpstream(() => (
        <Select.Root required>
          <Select.Trigger data-testid="trigger" />
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('aria-required', 'true');
    });
  });
});
