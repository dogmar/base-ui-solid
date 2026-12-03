import { expect, vi, describe, it } from 'vitest';
import { Combobox } from '@base-ui/solid/combobox';
import { screen } from '@solidjs/testing-library';
import { createRenderer, describeConformance, isJSDOM } from '#test-utils';

describe('<Combobox.Label />', () => {
  const { render } = createRenderer();
  describeConformance(
    (props) => <Combobox.Label {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Combobox.Root>
            {node()}
            <Combobox.Trigger>Open</Combobox.Trigger>
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.Input />
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        ));
      },
    }),
  );

  // Solid has no React.captureOwnerStack; retain the upstream external-input warning contract.
  it('warns without relying on React.captureOwnerStack when labeling an external input', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await render(() => (
      <Combobox.Root>
        <Combobox.Label>Fruit</Combobox.Label>
        <Combobox.Input />
      </Combobox.Root>
    ));
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('<Combobox.Label> labels <Combobox.Trigger> only.'),
    );
  });

  it.skipIf(!isJSDOM)('does not run the development warning in production', async () => {
    const nodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await render(() => (
        <Combobox.Root>
          <Combobox.Label>Fruit</Combobox.Label>
          <Combobox.Input />
        </Combobox.Root>
      ));
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = nodeEnv;
    }
  });

  describe('prop: render', () => {
    // Deliberately omitted: this part excludes id from its props and Solid cannot
    // inspect a callback's custom id as React can inspect a JSX render element.
    // eslint-disable-next-line vitest/no-disabled-tests -- permanent React JSX introspection difference, retained for upstream tracking
    it.skip('labels the trigger with the id of the render element', async () => {
      await render(() => (
        <Combobox.Root>
          <Combobox.Label render={(props) => <div {...props} id="custom" />}>Fruit</Combobox.Label>
          <Combobox.Trigger>Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Input />
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      expect(screen.getByText('Fruit')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately omitted from React's ComboboxLabel.test.tsx: Solid render callbacks are opaque,
    // so the parent cannot inspect an explicit undefined id and suppress its generated label id.
    it.todo('does not reference a missing id when the render element removes it');
  });
});
