import { omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePopupTree } from '../../utils/popups/tree/PopupTree';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import {
  useNavigationMenuRootContext,
  useNavigationMenuTreeContext,
} from '../root/NavigationMenuRootContext';
import { isOutsideMenuEvent } from '../utils/isOutsideMenuEvent';
import { CompositeItem } from '../../internals/composite/item/CompositeItem';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { applyRef } from '../../solid-utils/refs';

/**
 * A link in the navigation menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuLink(componentProps: NavigationMenuLink.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'className',
    'class',
    'render',
    'active',
    'closeOnClick',
    'style',
    'ref',
  );

  const active = () => componentProps.active ?? false;

  const { setValue, popupElement, positionerElement, rootRef } = useNavigationMenuRootContext();
  const nodeId = useNavigationMenuTreeContext();
  const tree = usePopupTree();

  const state: NavigationMenuLinkState = {
    get active() {
      return active();
    },
  };

  const defaultProps: HTMLProps = {
    get 'aria-current'() {
      return active() ? 'page' : undefined;
    },
    tabindex: undefined,
    onClick(event: MouseEvent) {
      if (untrack(() => componentProps.closeOnClick ?? false)) {
        setValue(null, createChangeEventDetails(REASONS.linkPress, event));
      }
    },
    onFocusOut(event: FocusEvent) {
      if (
        untrack(positionerElement) &&
        untrack(popupElement) &&
        isOutsideMenuEvent(
          {
            currentTarget: event.currentTarget as HTMLElement,
            relatedTarget: event.relatedTarget as HTMLElement | null,
          },
          { popupElement: untrack(popupElement), rootRef, tree, nodeId },
        )
      ) {
        setValue(null, createChangeEventDetails(REASONS.focusOut, event));
      }
    },
  };

  return (
    <CompositeItem
      tag="a"
      render={componentProps.render}
      className={componentProps.className}
      class={componentProps.class}
      style={componentProps.style}
      state={state}
      refs={[(el: HTMLElement | null) => applyRef(componentProps.ref, el)]}
      props={[defaultProps, elementProps]}
    />
  );
}

export interface NavigationMenuLinkState {
  /**
   * Whether the link is the currently active page.
   */
  active: boolean;
}

export interface NavigationMenuLinkProps extends BaseUIComponentProps<
  'a',
  NavigationMenuLinkState
> {
  /**
   * Whether the link is the currently active page.
   * @default false
   */
  active?: boolean | undefined;
  /**
   * Whether to close the navigation menu when the link is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined;
}

export namespace NavigationMenuLink {
  export type State = NavigationMenuLinkState;
  export type Props = NavigationMenuLinkProps;
}
