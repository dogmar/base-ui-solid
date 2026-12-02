import { describe, it } from 'vitest';

describe('NavigationMenuRootContext', () => {
  // Deliberately omitted: packages/react/src/navigation-menu/root/NavigationMenuRootContext.test.ts
  // tests React Context.displayName in development and production. Solid's context has no
  // displayName property. Retain these stubs for upstream comparisons; revisit if Solid adds
  // equivalent context metadata rather than attaching a React-only field to the context.
  // eslint-disable-next-line vitest/no-disabled-tests -- React-only context metadata.
  it.todo('sets a development display name');
  // eslint-disable-next-line vitest/no-disabled-tests -- React-only context metadata.
  it.todo('omits the display name in production');
});
