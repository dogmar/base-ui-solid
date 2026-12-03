import { createSignal, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useTestInteractions } from '#test-utils';
import { flip, offset, shift } from '@floating-ui/dom';
import { getEmptyRootStore } from '../../src/utils/popups/floating-root/getEmptyRootStore';
import { FloatingFocusManager } from '../../src/utils/popups/focus/FloatingFocusManager';
import { PopupTreeNode, usePopupNodeId } from '../../src/utils/popups/tree/PopupTree';
import { FloatingPortal } from '../../src/utils/popups/portal/FloatingPortal';
import { safePolygon } from '../../src/utils/popups/interactions/safePolygon';
import { useHoverPopupInteraction } from '../../src/utils/popups/interactions/useHoverPopupInteraction';
import { useHoverTriggerInteraction } from '../../src/utils/popups/interactions/useHoverTriggerInteraction';
import { useDismiss } from '../../src/utils/popups/interactions/useDismiss';
import { useFocus } from '../../src/utils/popups/interactions/useFocus';
import { useFloating } from './useFloating';

interface SubItemProps {
  label: string;
  href: string;
}

/** @internal */
export function NavigationSubItem(
  props: SubItemProps & JSX.AnchorHTMLAttributes<HTMLAnchorElement>,
) {
  return <a {...omit(props, 'label')}>{props.label}</a>;
}

interface ItemProps {
  label: string;
  href: string;
  children?: JSX.Element;
}

/** @internal */
export function NavigationItem(props: ItemProps & JSX.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const [open, setOpen] = createSignal(false);
  const hasChildren = 'children' in props;
  const fallbackStore = getEmptyRootStore();

  const nodeId = usePopupNodeId();

  const { floatingStyles, refs, context } = useFloating({
    get open() {
      return open();
    },
    get nodeId() {
      return nodeId();
    },
    onOpenChange: setOpen,
    middleware: [offset(8), flip(), shift()],
    placement: 'right-start',
  });

  const hoverStore = hasChildren ? context.rootStore : fallbackStore;
  const hoverReferenceProps = useHoverTriggerInteraction(hoverStore, {
    handleClose: safePolygon(),
    triggerElementRef: hasChildren ? refs.domReference : undefined,
  });
  useHoverPopupInteraction(hoverStore);

  const { getReferenceProps, getFloatingProps } = useTestInteractions([
    { reference: hoverReferenceProps },
    useFocus(context.rootStore, {
      enabled: hasChildren,
    }),
    useDismiss(context.rootStore, {
      enabled: hasChildren,
    }),
  ]);

  return (
    <PopupTreeNode id={nodeId()}>
      <li>
        <a href={props.href} ref={refs.setReference} {...getReferenceProps()}>
          {props.label}
        </a>
      </li>
      <FloatingPortal>
        {open() && (
          <FloatingFocusManager store={context.rootStore} modal={false} initialFocus={false}>
            <div
              data-testid="subnavigation"
              ref={refs.setFloating}
              style={floatingStyles()}
              {...getFloatingProps()}
            >
              <button type="button" onClick={() => setOpen(false)}>
                Close
              </button>
              <ul>{props.children}</ul>
            </div>
          </FloatingFocusManager>
        )}
      </FloatingPortal>
    </PopupTreeNode>
  );
}

interface NavigationProps {
  children?: JSX.Element;
}

/** @internal */
export function Navigation(props: NavigationProps) {
  return (
    <nav>
      <ul>{props.children}</ul>
    </nav>
  );
}

/** @internal */
export function Main() {
  return (
    <>
      <h1>Navigation</h1>
      <div>
        <Navigation>
          <NavigationItem label="Home" href="#" />
          <NavigationItem label="Product" href="#">
            <NavigationSubItem label="Link 1" href="#" />
            <NavigationSubItem label="Link 2" href="#" />
            <NavigationSubItem label="Link 3" href="#" />
          </NavigationItem>
          <NavigationItem label="About" href="#" />
        </Navigation>
      </div>
    </>
  );
}
