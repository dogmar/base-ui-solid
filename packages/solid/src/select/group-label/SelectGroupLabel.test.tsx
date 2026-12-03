import { Show, flush } from 'solid-js';
import {
  renderWithProps,
  captureRenderError,
  createRenderer,
  describeConformance,
} from '#test-utils';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Select.GroupLabel />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an aria-hidden label element', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Select.GroupLabel data-testid="group-label">Fruits</Select.GroupLabel>
                <Select.Item value="a">Apple</Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const label = screen.getByTestId('group-label');
    expect(label).toHaveAttribute('aria-hidden', 'true');
    expect(label).toHaveTextContent('Fruits');
  });

  it('respects an explicit id', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group data-testid="group">
                <Select.GroupLabel data-testid="group-label" id="fruits-label">
                  Fruits
                </Select.GroupLabel>
                <Select.Item value="a">Apple</Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    expect(screen.getByTestId('group-label').id).toBe('fruits-label');
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', 'fruits-label');
  });

  describeConformance(
    (props) => <Select.GroupLabel {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Select.Root open>
            <Select.Group>{node()}</Select.Group>
          </Select.Root>
        ));
      },
    }),
  );

  it('is hidden from the accessibility tree by default', async () => {
    await renderUpstream(() => (
      <Select.Root open>
        <Select.Group>
          <Select.GroupLabel>Fruits</Select.GroupLabel>
        </Select.Group>
      </Select.Root>
    ));

    expect(screen.getByText('Fruits')).toHaveAttribute('aria-hidden', 'true');
  });

  it('allows overriding aria-hidden', async () => {
    await renderUpstream(() => (
      <Select.Root open>
        <Select.Group>
          <Select.GroupLabel aria-hidden={undefined}>Fruits</Select.GroupLabel>
        </Select.Group>
      </Select.Root>
    ));

    expect(screen.getByText('Fruits')).not.toHaveAttribute('aria-hidden');
  });

  it('throws a descriptive error when rendered outside <Select.Group>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Select.Root open>
            <Select.GroupLabel />
          </Select.Root>
        )),
      ).toThrow(
        'Base UI: SelectGroupContext is missing. SelectGroup parts must be placed within <Select.Group>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('prop: render', () => {
    it('labels the group with the id of the render element', async () => {
      await renderUpstream(() => (
        <Select.Root open>
          <Select.Group>
            <Select.GroupLabel render="div" id="custom">
              Fruits
            </Select.GroupLabel>
          </Select.Group>
        </Select.Root>
      ));

      expect(screen.getByText('Fruits')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/select/group-label/SelectGroupLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Select.Root open>
          <Select.Group>
            <Select.GroupLabel render="div" id={undefined}>
              Fruits
            </Select.GroupLabel>
          </Select.Group>
        </Select.Root>
      ));

      expect(screen.getByText('Fruits')).not.toHaveAttribute('id');
      expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
    });
  });

  it('removes the group aria-labelledby attribute when unmounted', async () => {
    function Test(props: { labelMounted: boolean }) {
      return (
        <Select.Root open>
          <Select.Group>
            {props.labelMounted && <Select.GroupLabel id="group-label">Fruits</Select.GroupLabel>}
          </Select.Group>
        </Select.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, Test, { labelMounted: true });

    const group = screen.getByRole('group');
    expect(group).toHaveAttribute('aria-labelledby', 'group-label');

    await setProps({ labelMounted: false });

    expect(screen.queryByText('Fruits')).toBe(null);
    expect(group).not.toHaveAttribute('aria-labelledby');
  });

  it('does not let an older label cleanup clear a newer label', async () => {
    function Test(props: { labels: 'old' | 'both' | 'new' }) {
      return (
        <Select.Root open>
          <Select.Group>
            {props.labels !== 'new' && <Select.GroupLabel id="old-label">Old</Select.GroupLabel>}
            {props.labels !== 'old' && <Select.GroupLabel id="new-label">New</Select.GroupLabel>}
          </Select.Group>
        </Select.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, Test, { labels: 'old' });

    const group = screen.getByRole('group');
    expect(group).toHaveAttribute('aria-labelledby', 'old-label');

    await setProps({ labels: 'both' });
    expect(group).toHaveAttribute('aria-labelledby', 'new-label');

    await setProps({ labels: 'new' });
    expect(group).toHaveAttribute('aria-labelledby', 'new-label');
  });

  it('updates explicit and generated ids independently of ref churn', async () => {
    const firstRef = vi.fn();
    const secondRef = vi.fn();

    function Test(props: { id?: string | undefined; labelRef: Select.GroupLabel.Props['ref'] }) {
      return (
        <Select.Root open>
          <Select.Group>
            <Select.GroupLabel id={props.id} ref={props.labelRef}>
              Fruits
            </Select.GroupLabel>
          </Select.Group>
        </Select.Root>
      );
    }

    const { setProps } = await renderWithProps<Parameters<typeof Test>[0]>(renderUpstream, Test, {
      labelRef: firstRef,
    });

    const group = screen.getByRole('group');
    const label = screen.getByText('Fruits');
    const generatedId = label.id;
    expect(group).toHaveAttribute('aria-labelledby', generatedId);

    await setProps({ id: 'custom-label', labelRef: secondRef });
    expect(group).toHaveAttribute('aria-labelledby', 'custom-label');
    // Solid assigns a ref when the element mounts. Label registration follows the id signal.

    await setProps({ id: undefined, labelRef: secondRef });
    expect(group).toHaveAttribute('aria-labelledby', generatedId);
  });

  it('replaces and unregisters its label in Strict Mode', async () => {
    function Test(props: { labelId?: string | undefined }) {
      return (
        <Select.Root open>
          <Select.Group>
            {/* Exercise replacement through a keyed Solid branch. */}
            <Show when={props.labelId} keyed>
              {(id) => <Select.GroupLabel id={id}>{id}</Select.GroupLabel>}
            </Show>
          </Select.Group>
        </Select.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, Test, { labelId: 'first-label' });

    const group = screen.getByRole('group');
    expect(group).toHaveAttribute('aria-labelledby', 'first-label');

    await setProps({ labelId: 'second-label' });
    expect(group).toHaveAttribute('aria-labelledby', 'second-label');

    await setProps({ labelId: undefined });
    expect(group).not.toHaveAttribute('aria-labelledby');
  });
});
