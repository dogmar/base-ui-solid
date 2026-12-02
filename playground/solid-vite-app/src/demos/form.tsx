import { createSignal } from 'solid-js';
import { Field } from '@base-ui/solid/field';
import { Form } from '@base-ui/solid/form';
import { Button } from '@base-ui/solid/button';
import styles from 'docs/src/app/(docs)/react/components/form/demos/hero/css-modules/index.module.css';

export default function ExampleForm() {
  const [errors, setErrors] = createSignal({});
  const [submitted, setSubmitted] = createSignal('');
  const [loading, setLoading] = createSignal(false);

  return (
    <Form
      class={styles.Form}
      errors={errors()}
      onSubmit={async (event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const value = formData.get('url') as string;

        setSubmitted('');
        setLoading(true);
        const response = await submitForm(value);
        const serverErrors = {
          url: response.error,
        };

        setErrors(serverErrors);
        if (response.success) {
          setSubmitted(`Submitted ${value}`);
        }
        setLoading(false);
      }}
    >
      <Field.Root name="url" class={styles.Field}>
        <Field.Label class={styles.Label}>Homepage</Field.Label>
        <Field.Control
          type="url"
          required
          defaultValue="https://example.com"
          placeholder="https://example.com"
          pattern="https?://.*"
          class={styles.Input}
        />
        <Field.Error class={styles.Error} />
      </Field.Root>
      <Button type="submit" disabled={loading()} focusableWhenDisabled class={styles.Button}>
        Submit
      </Button>
      <p role="status">{submitted()}</p>
    </Form>
  );
}

async function submitForm(value: string) {
  try {
    const url = new URL(value);

    if (url.hostname.endsWith('example.com')) {
      return { error: 'The example domain is not allowed' };
    }
  } catch {
    return { error: 'This is not a valid URL' };
  }

  return { success: true };
}
