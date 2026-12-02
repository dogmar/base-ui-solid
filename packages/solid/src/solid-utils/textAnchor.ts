import { isServer } from '@solidjs/web';

/**
 * Creates an identity-stable empty text node to place around a node that must not be detached
 * when its siblings change (PORTING.md rule 45). On the server there is no DOM and no later
 * reconciliation to protect against, so it returns `undefined`, which renders nothing.
 */
export function createTextAnchor(): Text | undefined {
  return isServer ? undefined : document.createTextNode('');
}
