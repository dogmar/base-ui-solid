import { waitFor, render, screen } from '@solidjs/testing-library';
import { createRenderer, describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Combobox.Group />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a group labelled by its GroupLabel', async () => {
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Group data-testid="group">
                  <Combobox.GroupLabel data-testid="label">Fruits</Combobox.GroupLabel>
                  <Combobox.Item value="a">a</Combobox.Item>
                </Combobox.Group>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
    await flushMicrotasks();

    const group = screen.getByTestId('group');
    const label = screen.getByTestId('label');
    expect(group).toHaveAttribute('role', 'group');
    expect(label.id).not.toBe('');
    expect(group).toHaveAttribute('aria-labelledby', label.id);
    expect(label).toHaveAttribute('aria-hidden', 'true');
  });

  it('uses rowgroup in grid mode', async () => {
    render(() => (
      <Combobox.Root defaultOpen grid>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Group data-testid="group">
                  <Combobox.Row>
                    <Combobox.Item value="a">a</Combobox.Item>
                  </Combobox.Row>
                </Combobox.Group>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('group')).toHaveAttribute('role', 'rowgroup');
    expect(screen.getByRole('row')).toBeInTheDocument();
    expect(screen.getByRole('gridcell')).toBeInTheDocument();
  });

  it('renders group-scoped items through Collection with the items prop', async () => {
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Group items={['x', 'y']}>
                  <Combobox.Collection>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.Collection>
                </Combobox.Group>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
    await flushMicrotasks();

    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  describeConformance(
    (props) => <Combobox.Group {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Combobox.Root open>{node()}</Combobox.Root>);
      },
    }),
  );

  it('should render group with label', async () => {
    await renderUpstream(() => (
      <Combobox.Root open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Group>
                <Combobox.GroupLabel>Fruits</Combobox.GroupLabel>
                <Combobox.Item value="apple">Apple</Combobox.Item>
                <Combobox.Item value="banana">Banana</Combobox.Item>
              </Combobox.Group>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby');
    await waitFor(() => {
      expect(screen.getByText('Fruits')).toBeVisible();
    });
  });

  it('should associate label with group', async () => {
    await renderUpstream(() => (
      <Combobox.Root open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Group>
              <Combobox.GroupLabel>Vegetables</Combobox.GroupLabel>
              <Combobox.Item value="carrot">Carrot</Combobox.Item>
              <Combobox.Item value="lettuce">Lettuce</Combobox.Item>
            </Combobox.Group>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const Group = screen.getByRole('group');
    const label = screen.getByText('Vegetables');
    expect(Group).toHaveAttribute('aria-labelledby', label.id);
  });
});
