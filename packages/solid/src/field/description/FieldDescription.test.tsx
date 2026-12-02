import { createRenderer , describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Field } from '../index';

describe('<Field.Description />', () => {
  it('renders a p element', () => {
    render(() => (
      <Field.Root>
        <Field.Description data-testid="description">Message</Field.Description>
      </Field.Root>
    ));

    expect(screen.getByTestId('description').tagName).toBe('P');
  });

  it('should set aria-describedby on the control automatically', () => {
    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Description>Message</Field.Description>
      </Field.Root>
    ));

    flush();
    expect(screen.getByRole('textbox')).toHaveAttribute(
      'aria-describedby',
      screen.getByText('Message').id,
    );
  });

  it('should preserve user aria-describedby values on the control', () => {
    render(() => (
      <Field.Root>
        <Field.Control aria-describedby="external-description" />
        <Field.Description>Message</Field.Description>
      </Field.Root>
    ));

    flush();
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(
      `external-description ${screen.getByText('Message').id}`,
    );
  });

  it('does not register an empty description id', () => {
    render(() => (
      <Field.Root>
        <Field.Control aria-describedby="external-description" />
        <Field.Description id="">Message</Field.Description>
      </Field.Root>
    ));

    flush();
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-describedby', 'external-description');
  });

  it('reflects the disabled state from Field.Item', () => {
    render(() => (
      <Field.Root>
        <Field.Item disabled>
          <Field.Description data-testid="description">Message</Field.Description>
        </Field.Item>
      </Field.Root>
    ));

    expect(screen.getByTestId('description')).toHaveAttribute('data-disabled');
  });

  describeConformance(
    (props) => <Field.Description {...props} />,
    () => ({
      refInstanceof: window.HTMLParagraphElement,
      render(node) {
        return render(() => <Field.Root>{node()}</Field.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  describe('prop: render', () => {
    it('describes the control with the id of the render element', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Control />
          <Field.Description render="p" id="custom">
            Message
          </Field.Description>
        </Field.Root>
      ));

      expect(screen.getByText('Message')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-describedby', 'custom');
    });
  

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/field/description/FieldDescription.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Control />
          <Field.Description render="p" id={undefined}>
            Message
          </Field.Description>
        </Field.Root>
      ));

      expect(screen.getByText('Message')).not.toHaveAttribute('id');
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
    });
  
});

  
});
