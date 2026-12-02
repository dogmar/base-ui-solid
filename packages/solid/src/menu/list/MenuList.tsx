import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { createRenderEffect, untrack } from 'solid-js';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { BaseUIComponentProps } from '../../internals/types';
import { resolvePopupLabel } from '../../internals/resolvePopupLabel';
import { useMenuFilterImpl } from '../filter-root/MenuFilterContext';

/**
 * @internal
 */
export function MenuListPlain(componentProps: MenuList.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'id', 'ref');

  const rootContext = useMenuRootContext();
  const { store } = rootContext;

  const activeTriggerId = store.useState('activeTriggerId');
  const activeTriggerElement = store.useState('activeTriggerElement');
  const setListElement = store.useStateSetter('listElement');

  const id = useBaseUiId(() => componentProps.id as string | undefined);

  // The trigger reads `aria-controls` off the stored element, which an id change alone leaves in
  // place, so subscribers are told to read it again. Mounting publishes the element itself.
  const renderedIdRef = { current: untrack(id) };
  createRenderEffect(
    () => id(),
    (currentId) => {
      if (renderedIdRef.current !== currentId) {
        renderedIdRef.current = currentId;
        store.notifyAll();
      }
    },
  );

  const ariaLabelledBy = () =>
    resolvePopupLabel(componentProps, activeTriggerElement(), activeTriggerId());

  return useRenderElement('div', componentProps, {
    ref: [setListElement],
    props: [
      {
        get id() {
          return id();
        },
        role: 'menu' as const,
        // The popup focuses the list on a pointer open in place of itself.
        tabindex: -1,
        // `menu` is implicitly vertical, so only the non-default value needs to be rendered.
        get 'aria-orientation'() {
          return rootContext.orientation === 'horizontal' ? ('horizontal' as const) : undefined;
        },
        get 'aria-labelledby'() {
          return ariaLabelledBy();
        },
      },
      elementProps,
    ],
  });
}

/**
 * Groups menu items so other content, such as a filter input, can share the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuList(props: MenuList.Props): JSX.Element {
  const List = useMenuFilterImpl()?.List ?? MenuListPlain;
  return <List {...props} />;
}

export interface MenuListState {}

export interface MenuListProps extends BaseUIComponentProps<'div', MenuListState> {}

export namespace MenuList {
  export type Props = MenuListProps;
  export type State = MenuListState;
}
