import { createContext, useContext } from 'solid-js';

export const ComboboxRowContext = createContext<boolean>(false);

export function useComboboxRowContext() {
  return useContext(ComboboxRowContext);
}
