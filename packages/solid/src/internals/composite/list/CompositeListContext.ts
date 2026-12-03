import { createContext, useContext } from 'solid-js';
import type { RefObject } from '../../../solid-utils/refs';

export interface CompositeListRegistration<Metadata> {
  setIndex: (index: number) => void;
  metadata: Metadata | null;
  index: number | null;
  label: string | null | undefined;
  textRef: RefObject<HTMLElement> | undefined;
}

export interface CompositeListContextValue<Metadata> {
  register: (node: Element, registration: CompositeListRegistration<Metadata>) => void;
  unregister: (node: Element, setIndex: CompositeListRegistration<Metadata>['setIndex']) => void;
  subscribeMapChange: (fn: (map: Map<Element, Metadata>) => void) => () => void;
  guessIndex: () => number;
}

export const CompositeListContext = createContext<CompositeListContextValue<any>>({
  register: () => {},
  unregister: () => {},
  subscribeMapChange: () => () => {},
  guessIndex: () => -1,
});

export function useCompositeListContext() {
  return useContext(CompositeListContext);
}
