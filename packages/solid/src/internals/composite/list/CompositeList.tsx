import { createEffect, createSignal, onCleanup, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { CompositeListContext } from './CompositeListContext';
import { CompositeListModel } from './CompositeListModel';
import type { CompositeListModelParameters } from './CompositeListModel';

export type { CompositeMetadata } from './CompositeListModel';

export function useCompositeList<Metadata>(props: UseCompositeListParameters<Metadata>) {
  const [revision, setRevision] = createSignal(0, { ownedWrite: true });
  const list = untrack(
    () =>
      new CompositeListModel<Metadata>({
        elementsRef: props.elementsRef,
        labelsRef: props.labelsRef,
        onMapChange: props.onMapChange,
        requestFlush: () => setRevision((current) => current + 1),
      }),
  );

  // Registration runs during ref attachment. Flush once the batch's nodes are in the document.
  createEffect(
    () => ({
      revision: revision(),
      elementsRef: props.elementsRef,
      labelsRef: props.labelsRef,
      onMapChange: props.onMapChange,
    }),
    (current) => {
      list.onMapChange = current.onMapChange;
      list.setRefs(current.elementsRef, current.labelsRef);
      if (list.dirty) {
        list.flush();
      }
    },
  );
  void onCleanup(() => list.dispose());
  return list.context;
}

/** Provides context for a list of items in a composite component. */
export function CompositeList<Metadata>(props: CompositeList.Props<Metadata>): JSX.Element {
  const context = useCompositeList(props);
  return <CompositeListContext value={context}>{props.children}</CompositeListContext>;
}

export interface CompositeListState {}
export interface UseCompositeListParameters<Metadata> extends Omit<
  CompositeListModelParameters<Metadata>,
  'requestFlush'
> {}
export interface CompositeListProps<Metadata> extends UseCompositeListParameters<Metadata> {
  children: JSX.Element;
}
export namespace CompositeList {
  export type State = CompositeListState;
  export type Props<Metadata> = CompositeListProps<Metadata>;
}
