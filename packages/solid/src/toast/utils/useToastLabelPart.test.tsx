import { captureRenderError } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Toast } from '..';
import type { ToastRoot } from '../root/ToastRoot';
import { List, Button } from './test-utils';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function click(element: Element) {
  fireEvent.click(element);
  await settle();
}

interface LabelPartCase {
  name: string;
  Part: (props: any) => JSX.Element;
  field: 'title' | 'description';
  attribute: string;
}

const cases: LabelPartCase[] = [
  { name: 'Toast.Title', Part: Toast.Title, field: 'title', attribute: 'aria-labelledby' },
  {
    name: 'Toast.Description',
    Part: Toast.Description,
    field: 'description',
    attribute: 'aria-describedby',
  },
];

describe('useToastLabelPart', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe.each(cases)('<$name />', ({ Part, field, attribute }) => {
    async function renderInRoot(
      node: () => JSX.Element,
      toast: ToastRoot.ToastObject = { id: 'test' },
    ) {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Toast.Root toast={toast} data-testid="root">
              {node()}
            </Toast.Root>
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();
    }

    async function addToastFromManager() {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
          <Button />
        </Toast.Provider>
      ));
      await settle();

      await click(screen.getByRole('button', { name: 'add' }));
    }

    it('throws a descriptive error when rendered outside <Toast.Root>', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      try {
        expect(
          await captureRenderError(() => (
            <Toast.Provider>
              <Toast.Viewport>
                <Part />
              </Toast.Viewport>
            </Toast.Provider>
          )),
        ).toThrow(
          'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
        );
      } finally {
        errorSpy.mockRestore();
      }
    });

    it(`renders the toast ${field} by default`, async () => {
      await addToastFromManager();

      expect(screen.getByTestId(field)).toHaveTextContent(field);
    });

    it(`adds ${attribute} to the root element`, async () => {
      await addToastFromManager();

      expect(screen.getByTestId('root')).toHaveAttribute(attribute, screen.getByTestId(field).id);
    });

    it('does not render if it has no children', async () => {
      function AddButton() {
        const { add } = Toast.useToastManager();
        return (
          <button type="button" onClick={() => add({ [field]: undefined })}>
            add
          </button>
        );
      }

      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <List />
          </Toast.Viewport>
          <AddButton />
        </Toast.Provider>
      ));
      await settle();

      await click(screen.getByRole('button', { name: 'add' }));

      expect(screen.getByTestId('root')).not.toHaveAttribute(attribute);
      expect(screen.queryByTestId(field)).toBe(null);
    });

    it('renders a numeric zero child', async () => {
      await renderInRoot(() => <Part>{0}</Part>);

      expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('creates its children once', async () => {
      const created = vi.fn();
      function Child() {
        created();
        return <span data-testid="child">content</span>;
      }
      await renderInRoot(() => (
        <Part>
          <Child />
        </Part>
      ));

      expect(created).toHaveBeenCalledTimes(1);
      expect(screen.getAllByTestId('child')).toHaveLength(1);
    });

    describe('prop: render', () => {
      it('renders content passed through the render prop', async () => {
        await renderInRoot(() => (
          <Part
            render={(props: JSX.HTMLAttributes<HTMLDivElement>) => (
              <div {...props}>render prop content</div>
            )}
          />
        ));

        expect(screen.getByText('render prop content')).toBeInTheDocument();
      });

      it('renders content passed through a render function', async () => {
        await renderInRoot(() => (
          <Part
            render={(props: JSX.HTMLAttributes<HTMLDivElement>) => <div {...props}>render fn</div>}
          />
        ));

        expect(screen.getByText('render fn')).toBeInTheDocument();
      });

      it(`wires ${attribute} to a part rendered through the render prop`, async () => {
        await renderInRoot(() => (
          <Part
            render={(props: JSX.HTMLAttributes<HTMLDivElement>) => (
              <div {...props}>render prop content</div>
            )}
          />
        ));

        expect(screen.getByTestId('root')).toHaveAttribute(
          attribute,
          screen.getByText('render prop content').id,
        );
      });

      it(`renders the toast ${field} through a childless render prop`, async () => {
        await renderInRoot(() => <Part render="div" />, {
          id: 'test',
          [field]: 'Toast content',
        });

        expect(screen.getByText('Toast content')).toBeInTheDocument();
      });

      it('does not render a childless render prop when there is no content', async () => {
        await renderInRoot(() => <Part render="div" data-testid="part-render" />);

        expect(screen.queryByTestId('part-render')).toBe(null);
        expect(screen.getByTestId('root')).not.toHaveAttribute(attribute);
      });

      it('does not render when a render function returns no element', async () => {
        await renderInRoot(() => <Part data-testid="part-render" render={(() => null) as any} />);

        expect(screen.getByTestId('root')).toBeInTheDocument();
        expect(screen.queryByTestId('part-render')).toBe(null);
      });
    });

    it(`clears ${attribute} from the root when the content is removed`, async () => {
      function Fixture() {
        const [content, setContent] = createSignal<JSX.Element>('Toast content');
        return (
          <Toast.Provider>
            <Toast.Viewport>
              <Toast.Root toast={{ id: 'test' }} data-testid="root">
                <Part id="part">{content()}</Part>
              </Toast.Root>
            </Toast.Viewport>
            <button type="button" onClick={() => setContent(null)}>
              clear
            </button>
          </Toast.Provider>
        );
      }

      render(() => <Fixture />);
      await settle();

      const rootElement = screen.getByTestId('root');
      expect(rootElement).toHaveAttribute(attribute, 'part');

      await click(screen.getByRole('button', { name: 'clear' }));

      expect(screen.queryByText('Toast content')).toBe(null);
      expect(rootElement).not.toHaveAttribute(attribute);
    });

    it('does not let an older part cleanup clear a newer part', async () => {
      const [parts, setParts] = createSignal<'old' | 'both' | 'new'>('old');

      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Toast.Root toast={{ id: 'test' }} data-testid="root">
              <Show when={parts() !== 'new'}>
                <Part id="old-part">Old</Part>
              </Show>
              <Show when={parts() !== 'old'}>
                <Part id="new-part">New</Part>
              </Show>
            </Toast.Root>
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();

      const root = screen.getByTestId('root');
      expect(root).toHaveAttribute(attribute, 'old-part');

      setParts('both');
      await settle();
      expect(root).toHaveAttribute(attribute, 'new-part');

      setParts('new');
      await settle();
      expect(root).toHaveAttribute(attribute, 'new-part');
    });

    it('does not let an older part without an id clear a newer part', async () => {
      // Solid port note: React removes the old part's id through its `render` element's props,
      // which Solid can't introspect (PORTING.md rule 26); an explicitly empty `id` prop resolves
      // to no id the same way.
      const [oldId, setOldId] = createSignal('old-part');

      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Toast.Root toast={{ id: 'test' }} data-testid="root">
              <Part id={oldId()}>Old</Part>
              <Part id="new-part">New</Part>
            </Toast.Root>
          </Toast.Viewport>
        </Toast.Provider>
      ));
      await settle();

      const root = screen.getByTestId('root');
      expect(root).toHaveAttribute(attribute, 'new-part');

      setOldId('');
      await settle();
      expect(root).toHaveAttribute(attribute, 'new-part');
    });
  });
});
