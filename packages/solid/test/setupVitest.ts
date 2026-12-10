import { afterEach, beforeEach, expect, vi } from 'vitest';
import * as jestDomMatchers from '@testing-library/jest-dom/matchers';
import { reset } from '../src/base-utils/error';
import { resetAnimationFrameScheduler } from '../src/base-utils/useAnimationFrame';
import type {} from '@vitest/browser-playwright';
import './addVitestMatchers';

// Register jest-dom's matchers without importing '@testing-library/jest-dom/vitest'. That entry
// also augments vitest's `Assertion` with jest-dom's matcher types, which clash with the copy
// @vitest/browser declares (it loads through '@vitest/browser-playwright' above). The types
// come from @vitest/browser alone.
expect.extend(jestDomMatchers);

// jsdom does not implement PointerEvent; Base UI dispatches constructed
// pointer events (e.g. `dispatchClickWithModifiers`), so polyfill it with a
// MouseEvent subclass, mirroring @mui/internal-test-utils.
if (typeof globalThis.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    declare movementX: number;

    declare movementY: number;

    declare pointerId: number;

    declare pointerType: string;

    declare isPrimary: boolean;

    declare width: number;

    declare height: number;

    declare pressure: number;

    declare tiltX: number;

    declare tiltY: number;

    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.movementX = params.movementX ?? 0;
      this.movementY = params.movementY ?? 0;
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? '';
      this.isPrimary = params.isPrimary ?? false;
      this.width = params.width ?? 1;
      this.height = params.height ?? 1;
      this.pressure = params.pressure ?? 0;
      this.tiltX = params.tiltX ?? 0;
      this.tiltY = params.tiltY ?? 0;
    }
  }

  (globalThis as any).PointerEvent = PointerEventPolyfill;
}

// Match the upstream jsdom runner: pointer opening waits for a frame after native focus.
if (/jsdom/i.test(navigator.userAgent)) {
  window.requestAnimationFrame = (callback) =>
    Number(setTimeout(() => callback(performance.now()), 0));
  window.cancelAnimationFrame = (handle) => clearTimeout(handle);
}

if (!Element.prototype.setPointerCapture) {
  const captured = new WeakMap<Element, Set<number>>();
  Element.prototype.setPointerCapture = function setPointerCapture(pointerId) {
    const pointers = captured.get(this) ?? new Set<number>();
    pointers.add(pointerId);
    captured.set(this, pointers);
  };
  Element.prototype.releasePointerCapture = function releasePointerCapture(pointerId) {
    captured.get(this)?.delete(pointerId);
  };
  Element.prototype.hasPointerCapture = function hasPointerCapture(pointerId) {
    return captured.get(this)?.has(pointerId) ?? false;
  };
}

(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true;
afterEach(() => {
  vi.resetAllMocks();
  reset();
  resetAnimationFrameScheduler();
  (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true;
});

beforeEach(async () => {
  if (!/jsdom/i.test(navigator.userAgent)) {
    const { userEvent } = await import('vitest/browser');
    await userEvent.unhover(document.body);
  }
});
