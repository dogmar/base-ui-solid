import type { JSX } from '@solidjs/web';

import { createEffect } from 'solid-js';
import type { ComponentProps } from 'solid-js';

import { renderWithProps, createRenderer } from '#test-utils';

import { expect, describe, it } from 'vitest';

/* eslint-disable testing-library/render-result-naming-convention */

import { useRender } from '@base-ui/solid/use-render';

import { createRef } from '../solid-utils/refs';
import type { RefObject } from '../solid-utils/refs';

describe('useRender', () => {
  const { render } = createRenderer();

  it('render props does not overwrite className in a render function when unspecified', async () => {
    function TestComponent(props: {
      render: useRender.Parameters<{}, Element>['render'];
      className?: string;
    }) {
      const { render: renderProp, className } = props;
      const element = useRender({
        render: renderProp,
        props: {
          className,
        },
      });
      return element;
    }

    const { container } = await render(() => (
      <TestComponent
        render={(props: any, state: any) => (
          <span {...props} class={`my-span ${props.className ?? ''}`} {...state} />
        )}
      />
    ));

    const element = container.firstElementChild;

    expect(element).toHaveAttribute('class', 'my-span ');
  });

  it('refs are handled as expected', async () => {
    const refs: RefObject<HTMLElement>[] = [];

    function TestComponent(
      props: {
        render: useRender.Parameters<{}, Element>['render'];
        className?: string;
      } & JSX.HTMLAttributes<HTMLSpanElement>,
    ) {
      const { render: renderProp, ...otherProps } = props;
      const ref1 = createRef<HTMLElement>(null);
      const ref2 = createRef<HTMLElement>(null);

      createEffect(
        () => [],
        () => {
          refs[0] = ref1;
          refs[1] = ref2;
        },
      );

      const element = useRender({
        render: renderProp,
        ref: [ref1, ref2],
        props: otherProps,
      });
      return element;
    }

    const { container } = await render(() => (
      <TestComponent render={(props: any, state: any) => <span {...props} {...state} />} />
    ));
    expect(refs.length).toBe(2);

    expect(refs[0]).toEqual({ current: container.firstElementChild });
    expect(refs[1]).toEqual({ current: container.firstElementChild });
  });

  it.each([
    { name: 'rendering is disabled', enabled: false, forward: true },
    { name: 'the next renderer omits the ref', enabled: true, forward: false },
  ])('releases the previous element ref when $name', async ({ enabled, forward }) => {
    const ref = createRef<HTMLElement>();
    function Fixture(props: { enabled: boolean; forward: boolean }) {
      return useRender({
        ref,
        enabled: () => props.enabled,
        get render() {
          return props.forward ? 'span' : () => <em />;
        },
      });
    }
    const { container, setProps } = await renderWithProps<ComponentProps<typeof Fixture>>(
      render,
      Fixture,
      { enabled: true, forward: true },
    );
    const span = container.firstElementChild;
    expect(span).toBeInstanceOf(HTMLElement);
    expect(ref.current).toBe(span);
    await setProps({ enabled, forward });
    expect(span).not.toBeInTheDocument();
    expect(ref.current).toBeNull();
  });

  describe('param: defaultTagName', () => {
    it('renders div by default if no defaultTagName and no render params are provided', async () => {
      function TestComponent() {
        return useRender({});
      }

      const { container } = await render(() => <TestComponent />);
      expect(container.firstElementChild).toHaveProperty('tagName', 'DIV');
    });

    it('renders the element with the default tag with no render prop', async () => {
      function TestComponent(props: { defaultTagName: keyof JSX.IntrinsicElements }) {
        return useRender({
          get defaultTagName() {
            return props.defaultTagName;
          },
        });
      }

      const { container, setProps } = await renderWithProps<ComponentProps<typeof TestComponent>>(
        render,
        TestComponent,
        { defaultTagName: 'div' },
      );
      expect(container.firstElementChild).toHaveProperty('tagName', 'DIV');

      await setProps({ defaultTagName: 'span' });
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN');
    });

    it('is overwritten by the render prop', async () => {
      function TestComponent(props: {
        render: useRender.Parameters<{}, Element>['render'];
        defaultTagName: keyof JSX.IntrinsicElements;
      }) {
        return useRender({
          get render() {
            return props.render;
          },
          get defaultTagName() {
            return props.defaultTagName;
          },
        });
      }

      const { container, setProps } = await renderWithProps<ComponentProps<typeof TestComponent>>(
        render,
        TestComponent,
        { defaultTagName: 'div', render: 'span' },
      );
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN');

      await setProps({ defaultTagName: 'a' });
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN');
    });
  });

  describe('state to data attributes', () => {
    it('converts state to data attributes automatically', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'button',
          state: {
            active: true,
            index: 42,
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const button = container.firstElementChild;

      expect(button).toHaveAttribute('data-active', '');
      expect(button).toHaveAttribute('data-index', '42');
    });

    it('handles undefined values in state', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'div',
          state: {
            defined: 'value',
            notDefined: undefined,
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const div = container.firstElementChild;

      expect(div).toHaveAttribute('data-defined', 'value');
      expect(div).not.toHaveAttribute('data-notdefined');
    });

    it('merges state-based data attributes with existing props', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'button',
          state: {
            form: 'login',
          },
          props: {
            className: 'btn-primary',
            id: 'submit-btn',
            'data-existing': 'prop',
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const button = container.firstElementChild;

      expect(button).toHaveAttribute('data-form', 'login');

      expect(button).toHaveAttribute('class', 'btn-primary');
      expect(button).toHaveAttribute('id', 'submit-btn');

      expect(button).toHaveAttribute('data-existing', 'prop');
    });

    it('props override state-based data attributes', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'button',
          state: {
            active: true,
          },
          props: {
            'data-active': 'false',
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const button = container.firstElementChild;

      expect(button).toHaveAttribute('data-active', 'false');
    });

    it('handles empty state', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'span',
          state: {},
          props: {
            className: 'test-class',
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const span = container.firstElementChild;

      expect(span).toHaveAttribute('class', 'test-class');

      const attributeNames = Array.from(span?.attributes ?? [], (attr) => attr.name);
      expect(attributeNames.filter((name) => name.startsWith('data-'))).toEqual([]);
    });

    it('handles undefined state', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'div',
          state: undefined,
          props: {
            className: 'test-class',
            'data-from-props': 'value',
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const div = container.firstElementChild;

      expect(div).toHaveAttribute('class', 'test-class');
      expect(div).toHaveAttribute('data-from-props', 'value');
    });

    it('converts boolean values in state to data attributes', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'button',
          state: {
            active: true,
            disabled: false,
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const button = container.firstElementChild;

      expect(button).toHaveAttribute('data-active', '');
      expect(button).not.toHaveAttribute('data-disabled');
    });

    it('converts number values in state to data attributes', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'div',
          state: {
            count: 0,
            index: 42,
            percentage: 99.9,
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const div = container.firstElementChild;

      expect(div).not.toHaveAttribute('data-count');
      expect(div).toHaveAttribute('data-index', '42');
      expect(div).toHaveAttribute('data-percentage', '99.9');
    });

    it('supports custom stateAttributesMapping for kebab-case conversion', async () => {
      function TestComponent() {
        const element = useRender({
          render: 'button',
          state: {
            isActive: true,
            itemCount: 5,
            userName: 'John',
          },
          stateAttributesMapping: {
            isActive: (value) => (value ? { 'data-is-active': '' } : null),
            itemCount: (value) => ({ 'data-item-count': value.toString() }),
            userName: (value) => ({ 'data-user-name': value }),
          },
        });
        return element;
      }

      const { container } = await render(() => <TestComponent />);
      const button = container.firstElementChild;

      expect(button).toHaveAttribute('data-is-active', '');
      expect(button).toHaveAttribute('data-item-count', '5');
      expect(button).toHaveAttribute('data-user-name', 'John');
    });
  });
});
