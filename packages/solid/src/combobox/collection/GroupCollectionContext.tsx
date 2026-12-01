import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

interface GroupCollectionContext {
  items: Accessor<readonly any[]>;
}

const GroupCollectionContext = createOptionalContext<GroupCollectionContext>();

export function useGroupCollectionContext() {
  return useOptionalContext(GroupCollectionContext) ?? null;
}

export function GroupCollectionProvider(props: GroupCollectionProvider.Props): JSX.Element {
  const contextValue: GroupCollectionContext = {
    items: () => props.items,
  };

  return <GroupCollectionContext value={contextValue}>{props.children}</GroupCollectionContext>;
}

export namespace GroupCollectionProvider {
  export interface Props {
    children: JSX.Element;
    items: readonly any[];
  }
}
