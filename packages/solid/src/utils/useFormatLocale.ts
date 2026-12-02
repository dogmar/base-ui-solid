import type { Accessor } from 'solid-js';
import { useIsHydrating } from './useIsHydrating';

/** Use the same default locale on the server and during hydration, then the visitor's locale. */
export function useFormatLocale(locale: Accessor<Intl.LocalesArgument | undefined>) {
  const hydrating = useIsHydrating();
  return () => locale() ?? (hydrating() ? 'en-US' : undefined);
}
