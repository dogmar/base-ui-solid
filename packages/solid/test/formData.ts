import { vi } from 'vitest';
import { ownerWindow } from '../src/base-utils/owner';

/** Prevent submission and return the named form entry through the spy's result. */
export function createFormDataSpy(name: string) {
  return vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    event.preventDefault();
    return new (ownerWindow(event.currentTarget).FormData)(event.currentTarget).get(name);
  });
}
