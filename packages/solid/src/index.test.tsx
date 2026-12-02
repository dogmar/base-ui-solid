/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest';

import * as BaseUI from './index';

// Solid's package exports use wildcards instead of React's explicit subpath map.
// Expand those patterns so new public entrypoints participate automatically.
const publicModules = import.meta.glob<Record<string, unknown>>(
  ['./*/index.ts', '!./solid-utils/index.ts', '!./unstable-*/index.ts'],
  { eager: true },
);
const internalModules = import.meta.glob<Record<string, unknown>>(
  ['./internals/*.ts', '!./internals/*.test.ts'],
  {
    eager: true,
  },
);

describe('@base-ui/solid', () => {
  it('should resolve internals and auxiliary exports', () => {
    expect(Object.keys(internalModules).length).toBeGreaterThan(0);
    for (const [subpath, module] of Object.entries(internalModules)) {
      expect(module, `${subpath} failed to resolve`).toBeDefined();
    }
  });

  it('should have the correct root exports', () => {
    expect(Object.keys(publicModules).length).toBeGreaterThan(0);
    for (const [subpath, module] of Object.entries(publicModules)) {
      for (const exportKey of Object.keys(module)) {
        expect(
          (BaseUI as Record<string, unknown>)[exportKey],
          `${subpath}: ${exportKey}`,
        ).not.toBeUndefined();
      }
    }
  });
});
