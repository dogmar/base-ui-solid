import { createSignal, createEffect } from 'solid-js';
import { isHTMLElement } from '@floating-ui/utils/dom';
import { error } from '../../base-utils/error';
import { makeEventPreventable, mergeProps } from '../../merge-props';
import { useCompositeRootContext } from '../composite/root/CompositeRootContext';
import type { BaseUIEvent, HTMLProps } from '../types';
import { useFocusableWhenDisabled } from '../../utils/useFocusableWhenDisabled';
import { dispatchClickWithModifiers } from '../../utils/dispatchClickWithModifiers';
import type { RefCallback } from '../../solid-utils/refs';
import { callEventHandler } from '../../solid-utils/callEventHandler';

/**
 * Solid port of `useButton`. `parameters` should be a reactive object
 * (use getters for reactive values). `getButtonProps` keeps the props-getter
 * semantics of the React version: call it inside a reactive scope.
 */
export function useButton(parameters: UseButtonParameters = {}): UseButtonReturnValue {
  const disabled = () => parameters.disabled ?? false;
  const isNativeButton = () => parameters.native ?? true;
  const tabIndex = () => parameters.tabIndex ?? 0;

  const [buttonElement, setButtonElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });

  const compositeRootContext = useCompositeRootContext(true);
  const isCompositeItem = () => parameters.composite ?? compositeRootContext !== undefined;

  const { props: focusableWhenDisabledProps } = useFocusableWhenDisabled({
    get focusableWhenDisabled() {
      return parameters.focusableWhenDisabled;
    },
    get disabled() {
      return disabled();
    },
    get composite() {
      return isCompositeItem();
    },
    get tabIndex() {
      return tabIndex();
    },
    get isNativeButton() {
      return isNativeButton();
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => ({ nativeButton: isNativeButton(), element: buttonElement() }),
      ({ nativeButton, element }) => {
        if (!element) {
          return;
        }

        const isButtonTag = isButtonElement(element);

        if (nativeButton) {
          if (!isButtonTag) {
            error(
              'A component that acts as a button expected a native <button> because the ' +
                '`nativeButton` prop is true. Rendering a non-<button> removes native button ' +
                'semantics, which can impact forms and accessibility. Use a real <button> in the ' +
                '`render` prop, or set `nativeButton` to `false`.',
            );
          }
        } else if (isButtonTag) {
          error(
            'A component that acts as a button expected a non-<button> because the `nativeButton` ' +
              'prop is false. Rendering a <button> keeps native behavior while Base UI applies ' +
              'non-native attributes and handlers, which can add unintended extra attributes (such ' +
              'as `role` or `aria-disabled`). Use a non-<button> in the `render` prop, or set ' +
              '`nativeButton` to `true`.',
          );
        }
      },
    );
  }

  // handles a disabled composite button rendering another button, e.g.
  // <Toolbar.Button disabled render={(props) => <Menu.Trigger {...props} />} />
  // the `disabled` prop needs to pass through 2 `useButton`s then finally
  // delete the `disabled` attribute from DOM
  createEffect(
    () => ({
      button: buttonElement(),
      focusable:
        isCompositeItem() && disabled() && focusableWhenDisabledProps().disabled === undefined,
    }),
    ({ button, focusable }) => {
      // Both composed components have now applied their props to the shared DOM node.
      if (focusable && isButtonElement(button) && button.disabled) {
        button.disabled = false;
      }
    },
  );

  const getButtonProps = (externalProps: GenericButtonProps = {}) => {
    const {
      onClick: externalOnClick,
      onMouseDown: externalOnMouseDown,
      onKeyUp: externalOnKeyUp,
      onKeyDown: externalOnKeyDown,
      onPointerDown: externalOnPointerDown,
      ...otherExternalProps
    } = externalProps;

    return mergeProps(
      {
        onClick(event: MouseEvent) {
          if (disabled()) {
            event.preventDefault();
            return;
          }
          callEventHandler(externalOnClick, event);
        },
        onMouseDown(event: MouseEvent) {
          if (!disabled()) {
            callEventHandler(externalOnMouseDown, event);
          }
        },
        onKeyDown(event: BaseUIEvent<KeyboardEvent>) {
          if (disabled()) {
            return;
          }

          makeEventPreventable(event);
          callEventHandler(externalOnKeyDown, event);
          if (event.baseUIHandlerPrevented) {
            return;
          }

          const isCurrentTarget = event.target === event.currentTarget;
          const currentTarget = event.currentTarget as Element;
          const isButton = isButtonElement(currentTarget);
          const isLink = !isNativeButton() && isValidLinkElement(currentTarget);
          const shouldClick = isCurrentTarget && (isNativeButton() ? isButton : !isLink);
          const isEnterKey = event.key === 'Enter';
          const isSpaceKey = event.key === ' ';
          const role = currentTarget.getAttribute('role');
          const isTextNavigationRole =
            role?.startsWith('menuitem') || role === 'option' || role === 'gridcell';

          if (isCurrentTarget && isCompositeItem() && isSpaceKey) {
            if (event.defaultPrevented && isTextNavigationRole) {
              return;
            }

            event.preventDefault();

            // Only a native-mode item that isn't a real <button> is excluded.
            if (!isNativeButton() || isButton) {
              event.preventBaseUIHandler();
              dispatchClickWithModifiers(currentTarget, event);
            }

            return;
          }

          // Keyboard accessibility for native and non-native elements.
          if (!shouldClick || isNativeButton() || (!isSpaceKey && !isEnterKey)) {
            // Space activates links on keyup (`role="button"` semantics, matching the
            // composite path); prevent the page scroll Space would otherwise trigger.
            // Enter is left to the browser's native link activation.
            if (isCurrentTarget && isLink && isSpaceKey) {
              event.preventDefault();
            }
            return;
          }

          // Match native buttons: preventing the keydown's default cancels activation.
          if (event.defaultPrevented) {
            return;
          }

          event.preventDefault();

          if (isEnterKey) {
            event.preventBaseUIHandler();
            dispatchClickWithModifiers(currentTarget, event);
          }
        },
        onKeyUp(event: BaseUIEvent<KeyboardEvent>) {
          if (disabled()) {
            return;
          }

          // calling preventDefault in keyUp on a <button> will not dispatch a click event if Space is pressed
          // https://codesandbox.io/p/sandbox/button-keyup-preventdefault-dn7f0
          makeEventPreventable(event);
          callEventHandler(externalOnKeyUp, event);

          if (
            event.target === event.currentTarget &&
            isNativeButton() &&
            isCompositeItem() &&
            isButtonElement(event.currentTarget as HTMLElement) &&
            event.key === ' '
          ) {
            event.preventDefault();
            return;
          }

          if (event.baseUIHandlerPrevented) {
            return;
          }

          // Keyboard accessibility for non interactive elements.
          // Match native buttons: preventing the keyup's default cancels Space activation.
          if (
            event.target === event.currentTarget &&
            !isNativeButton() &&
            !isCompositeItem() &&
            !event.defaultPrevented &&
            event.key === ' '
          ) {
            event.preventBaseUIHandler();
            dispatchClickWithModifiers(event.currentTarget as Element, event);
          }
        },
        onPointerDown(event: PointerEvent) {
          if (disabled()) {
            event.preventDefault();
            return;
          }
          callEventHandler(externalOnPointerDown, event);
        },
      },
      isNativeButton() ? { type: 'button' } : { role: 'button' },
      focusableWhenDisabledProps(),
      otherExternalProps as HTMLProps,
    );
  };

  const buttonRef: RefCallback<HTMLElement> = (el) => {
    setButtonElement(el);
  };

  return {
    getButtonProps,
    buttonRef,
  };
}

function isButtonElement(elem: Element | null): elem is HTMLButtonElement {
  return isHTMLElement(elem) && elem.tagName === 'BUTTON';
}

function isValidLinkElement(elem: Element | null): elem is HTMLAnchorElement {
  return isHTMLElement(elem) && elem.tagName === 'A' && Boolean((elem as HTMLAnchorElement).href);
}

/**
 * The props `getButtonProps` receives: the props merged so far, whose handlers
 * may be functions or bound `[handler, data]` tuples.
 */
type GenericButtonProps = HTMLProps;

export interface UseButtonParameters {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Whether the button may receive focus even if it is disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined;
  tabIndex?: number | undefined;
  /**
   * Whether the component is being rendered as a native button.
   * @default true
   */
  native?: boolean | undefined;
  /**
   * Whether the button is part of a composite widget.
   * When `true`, keyboard activation for Space occurs on keydown rather than keyup.
   * @default inferred from CompositeRoot context
   */
  composite?: boolean | undefined;
}

export interface UseButtonReturnValue {
  /**
   * Resolver for the button props.
   * @param externalProps additional props for the button
   * @returns props that should be spread on the button
   */
  getButtonProps: (externalProps?: GenericButtonProps) => HTMLProps;
  /**
   * A ref to the button DOM element. This ref should be passed to the rendered element.
   * It is not a part of the props returned by `getButtonProps`.
   */
  buttonRef: RefCallback<HTMLElement>;
}

export interface UseButtonState {}
