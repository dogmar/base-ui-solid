import { createSignal, omit, onCleanup, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { closest, getTarget } from '../../base-utils/shadowDom';
import { useDismiss } from '../../utils/popups/interactions/useDismiss';
import { useHoverPopupInteraction } from '../../utils/popups/interactions/useHoverPopupInteraction';
import type { ElementProps } from '../../utils/popups/types';
import type { FloatingRootStore } from '../../utils/popups/floating-root/FloatingRootStore';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { CompositeRoot } from '../../internals/composite/root/CompositeRoot';
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext';
import { NAVIGATION_MENU_TRIGGER_IDENTIFIER } from '../utils/constants';
import { NavigationMenuDismissContext } from './NavigationMenuDismissContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { applyRef } from '../../solid-utils/refs';
import { mergeProps } from '../../merge-props';

/**
 * Contains a list of navigation menu items.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuList(componentProps: NavigationMenuList.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'ref');

  const {
    orientation,
    open,
    floatingRootStore,
    positionerElement,
    value,
    closeDelay,
    viewportElement,
    nested,
  } = useNavigationMenuRootContext();

  const interactionsEnabled = () => positionerElement() != null || value() == null;
  const hoverInteractionsEnabled = () =>
    positionerElement() != null || viewportElement() != null || value() == null;

  // The React version calls `useDismiss`/`useHoverPopupInteraction`
  // unconditionally with the active trigger's root store (or an inert
  // fallback). In Solid the hooks bind to a store once, so the interaction
  // scope is re-created per active store instead; it renders nothing.
  const [dismissProps, setDismissProps] = createSignal<ElementProps | undefined>(undefined, {
    ownedWrite: true,
  });

  function ListInteractions(props: { store: FloatingRootStore }): JSX.Element {
    const store = untrack(() => props.store);

    useHoverPopupInteraction(store, {
      get enabled() {
        return hoverInteractionsEnabled();
      },
      get closeDelay() {
        return closeDelay();
      },
    });

    const dismiss = useDismiss(store, {
      get enabled() {
        return interactionsEnabled();
      },
      outsidePressEvent: 'intentional',
      outsidePress(event) {
        const target = getTarget(event) as HTMLElement | null;
        const closestNavigationMenuTrigger = closest(
          target,
          `[${NAVIGATION_MENU_TRIGGER_IDENTIFIER}]`,
        );
        return closestNavigationMenuTrigger === null;
      },
    });

    setDismissProps(() => dismiss);
    onCleanup(() => {
      setDismissProps((prev) => (prev === dismiss ? undefined : prev));
    });

    return null;
  }

  const interactionsMount = (
    <Show when={floatingRootStore()} keyed>
      {(store) => <ListInteractions store={store} />}
    </Show>
  );

  const state: NavigationMenuListState = {
    get open() {
      return open();
    },
  };

  // `stopEventPropagation` won't stop the propagation if the end of the list is reached,
  // but we want to block it in this case.
  // When nested, skip this handler so arrow keys can reach the parent CompositeRoot.
  const defaultProps: HTMLProps = nested
    ? (EMPTY_OBJECT as HTMLProps)
    : {
        onKeyDown(event: KeyboardEvent) {
          const currentOrientation = untrack(orientation);
          const shouldStop =
            (currentOrientation === 'horizontal' &&
              (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) ||
            (currentOrientation === 'vertical' &&
              (event.key === 'ArrowUp' || event.key === 'ArrowDown'));

          if (shouldStop) {
            event.stopPropagation();
          }
        },
      };

  const props = [
    (merged: HTMLProps) => mergeProps(merged, dismissProps()?.floating),
    defaultProps,
    elementProps,
  ];

  // When nested, skip the CompositeRoot wrapper so that triggers can participate
  // in the parent Content's composite navigation context. The key propagation
  // guard is already omitted through `defaultProps` above.
  if (nested) {
    // `useRenderElement` is invoked inside the JSX children position so the
    // user's children are created under the dismiss context provider.
    return (
      <NavigationMenuDismissContext value={dismissProps}>
        <IsolateChildren>
          {interactionsMount}
          {useRenderElement('ul', componentProps, {
            state,
            ref: componentProps.ref,
            props,
          })}
        </IsolateChildren>
      </NavigationMenuDismissContext>
    );
  }

  return (
    <NavigationMenuDismissContext value={dismissProps}>
      <IsolateChildren>
        {interactionsMount}
        <CompositeRoot
          render={componentProps.render}
          className={componentProps.className}
          class={componentProps.class}
          style={componentProps.style}
          state={state}
          refs={[(el: HTMLElement | null) => applyRef(componentProps.ref, el)]}
          props={props}
          loopFocus={false}
          orientation={orientation()}
          tag="ul"
        />
      </IsolateChildren>
    </NavigationMenuDismissContext>
  );
}

export interface NavigationMenuListState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean;
}

export interface NavigationMenuListProps extends BaseUIComponentProps<
  'ul',
  NavigationMenuListState
> {}

export namespace NavigationMenuList {
  export type State = NavigationMenuListState;
  export type Props = NavigationMenuListProps;
}
