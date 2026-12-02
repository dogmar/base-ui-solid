import { untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { DialogInteractions } from './useDialogRoot';
import { DialogRootContext, useDialogRootContext } from './DialogRootContext';
import { DialogStore } from '../store/DialogStore';
import type { DialogRootProps } from './DialogRoot';
import {
  PopupHandleAttachment,
  usePopupRoot,
  usePopupRootSync,
  type PayloadChildRenderFunction,
} from '../../utils/popups/popupRoot';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

export function useRenderDialogRoot<Payload>(
  mode: DialogRootMode,
  props: DialogRootProps<Payload>,
): JSX.Element {
  const isDrawer = mode === 'drawer';
  const isAlertDialog = mode === 'alert-dialog';
  const modal = () => (isAlertDialog ? true : (props.modal ?? true));
  const disablePointerDismissal = () => isAlertDialog || (props.disablePointerDismissal ?? false);
  const role: 'dialog' | 'alertdialog' = isAlertDialog ? 'alertdialog' : 'dialog';

  const parentStore = useDialogRootContext(true);
  const nested = parentStore != null;

  const { store, open, mounted, payload } = usePopupRoot(props, (initialState, defaultPopupId) =>
    untrack(
      () =>
        new DialogStore<Payload>(
          {
            ...initialState,
            modal: modal(),
            disablePointerDismissal: disablePointerDismissal(),
            nested,
            role,
          },
          defaultPopupId,
        ),
    ),
  );

  store.useSyncedValues({
    get modal() {
      return modal();
    },
    get disablePointerDismissal() {
      return disablePointerDismissal();
    },
    nested,
    role,
  });

  usePopupRootSync(store, open);

  // Detached triggers share this one Root, so keeping its interactions enabled eagerly is cheap.
  // The trigger props they publish then stay stable, so opening and closing doesn't re-render
  // inactive triggers.
  const shouldRenderInteractions = () => open() || mounted() || props.handle != null;

  const resolveChildren = (): JSX.Element => {
    // Read `props.children` exactly once: the compiled children getter
    // instantiates the subtree per access, and a discarded extra copy keeps
    // its effects alive, fighting the rendered copy over store state.
    const children = untrack(() => props.children);
    if (typeof children === 'function') {
      return (children as PayloadChildRenderFunction<Payload>)({
        get payload() {
          return payload();
        },
      });
    }
    return children as JSX.Element;
  };

  return (
    <DialogRootContext value={store as DialogStore<unknown>}>
      <IsolateChildren>
        <Show when={props.handle}>
          {(handle) => <PopupHandleAttachment handle={handle()} store={store} />}
        </Show>
        <DialogInteractions
          store={store}
          parentContext={parentStore?.context}
          isDrawer={isDrawer}
          enabled={shouldRenderInteractions()}
        />
        {resolveChildren()}
      </IsolateChildren>
    </DialogRootContext>
  );
}

type DialogRootMode = 'dialog' | 'drawer' | 'alert-dialog';
