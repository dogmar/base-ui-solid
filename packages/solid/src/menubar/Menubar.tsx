import { createSignal, omit, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  PopupTree,
  PopupTreeNode,
  usePopupNodeId,
  usePopupTree,
} from '../utils/popups/tree/PopupTree';
import { type MenuRoot } from '../menu/root/MenuRoot';
import type { BaseUIComponentProps } from '../internals/types';
import { MenubarContext, useMenubarContext } from './MenubarContext';
import { CompositeRoot } from '../internals/composite/root/CompositeRoot';
import { useBaseUiId } from '../internals/useBaseUiId';
import { getMenuTreeEvents } from '../menu/utils/menuTreeEvents';
import type { MenuNodeOpenChangeDetails } from '../menu/utils/menuTreeEvents';
import type { StateAttributesMapping } from '../internals/getStateAttributesProps';
import * as MenubarDataAttributes from './MenubarDataAttributes';
import { REASONS } from '../internals/reasons';
import { createRef, type Ref } from '../solid-utils/refs';

const menubarStateAttributesMapping: StateAttributesMapping<MenubarState> = {
  hasSubmenuOpen(value) {
    return value ? { [MenubarDataAttributes.hasSubmenuOpen]: '' } : null;
  },
};

/**
 * The container for menus.
 *
 * Documentation: [Base UI Menubar](https://base-ui.com/react/components/menubar)
 */
export function Menubar(props: Menubar.Props): JSX.Element {
  const elementProps = omit(
    props,
    'orientation',
    'loopFocus',
    'render',
    'className',
    'class',
    'modal',
    'disabled',
    'id',
    'style',
    'ref',
    'children',
  );

  const orientation = () => props.orientation ?? 'horizontal';
  const loopFocus = () => props.loopFocus ?? true;
  const modal = () => props.modal ?? true;
  const disabled = () => props.disabled ?? false;

  const [contentElement, setContentElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [hasSubmenuOpen, setHasSubmenuOpen] = createSignal(false, { ownedWrite: true });

  const id = useBaseUiId(() => props.id as string | undefined);

  const state: MenubarState = {
    get orientation() {
      return orientation();
    },
    get modal() {
      return modal();
    },
    get hasSubmenuOpen() {
      return hasSubmenuOpen();
    },
  };

  const contentRef = createRef<HTMLDivElement>();
  const allowMouseUpTriggerRef = { current: false };

  const context: MenubarContext = {
    get contentElement() {
      return contentElement();
    },
    setContentElement,
    setHasSubmenuOpen,
    get hasSubmenuOpen() {
      return hasSubmenuOpen();
    },
    get modal() {
      return modal();
    },
    get disabled() {
      return disabled();
    },
    get orientation() {
      return orientation();
    },
    allowMouseUpTriggerRef,
    get rootId() {
      return id();
    },
  };

  return (
    <MenubarContext value={context}>
      <PopupTree>
        <MenubarContent>
          <CompositeRoot<{}, MenubarState>
            render={props.render}
            class={props.class}
            className={props.className}
            style={props.style}
            state={state}
            stateAttributesMapping={menubarStateAttributesMapping}
            refs={[
              props.ref as Ref<HTMLElement>,
              setContentElement,
              contentRef as Ref<HTMLElement>,
            ]}
            props={[
              {
                role: 'menubar',
                get id() {
                  return id();
                },
                get 'aria-orientation'() {
                  return orientation();
                },
              },
              elementProps,
            ]}
            orientation={orientation()}
            loopFocus={loopFocus()}
            enableHomeAndEndKeys
            highlightItemOnHover={hasSubmenuOpen()}
          >
            {props.children}
          </CompositeRoot>
        </MenubarContent>
      </PopupTree>
    </MenubarContext>
  );
}

function MenubarContent(props: { children?: JSX.Element | undefined }): JSX.Element {
  const nodeId = usePopupNodeId();
  const menuEvents = getMenuTreeEvents(usePopupTree()!);
  const rootContext = useMenubarContext();

  function onSubmenuOpenChange(details: MenuNodeOpenChangeDetails) {
    // eslint-disable-next-line no-console
    console.log('[debug menubar nodeOpenChange]', JSON.stringify(details), 'own node', nodeId());
    if (!details.nodeId || details.parentNodeId !== nodeId()) {
      return;
    }

    if (details.open) {
      if (!rootContext.hasSubmenuOpen) {
        rootContext.setHasSubmenuOpen(true);
      }
    } else if (
      details.reason !== REASONS.siblingOpen &&
      details.reason !== REASONS.listNavigation
    ) {
      rootContext.setHasSubmenuOpen(false);
    }
  }

  // Registered during setup (rather than in an effect) so open changes emitted while the
  // menubar's subtree mounts are not dropped; mirrors the `setOpen` wiring in `MenuRoot`.
  menuEvents.on('nodeOpenChange', onSubmenuOpenChange);
  void onCleanup(() => {
    menuEvents.off('nodeOpenChange', onSubmenuOpenChange);
  });

  return <PopupTreeNode id={nodeId()}>{props.children}</PopupTreeNode>;
}

export interface MenubarState {
  /**
   * The orientation of the menubar.
   */
  orientation: MenuRoot.Orientation;
  /**
   * Whether the menubar is modal.
   */
  modal: boolean;
  /**
   * Whether any submenu within the menubar is open.
   */
  hasSubmenuOpen: boolean;
}

export interface MenubarProps extends BaseUIComponentProps<'div', MenubarState> {
  /**
   * Whether the menubar is modal.
   * @default true
   */
  modal?: boolean | undefined;
  /**
   * Whether the whole menubar is disabled.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * The orientation of the menubar.
   * @default 'horizontal'
   */
  orientation?: MenuRoot.Orientation | undefined;
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined;
}

export namespace Menubar {
  export type State = MenubarState;
  export type Props = MenubarProps;
}
