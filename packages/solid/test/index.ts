/**
 * Shared test helpers for the Solid port, resolved via the `#test-utils`
 * import map entry (mirroring the React package's `#test-utils`).
 */

export const isJSDOM = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

export {
  enterWithMouse,
  firePointer,
  moveMouse,
  pressWithScreenReader,
  pressWithTouch,
} from './pointer';

export { describeConformance } from './describeConformance';
export { createRenderer } from './createRenderer';
export { act, flushMicrotasks } from './wait';

export const isBlink =
  !isJSDOM && typeof navigator !== 'undefined' && /Chrome|Chromium/.test(navigator.userAgent);
export const isWebKit =
  !isJSDOM &&
  typeof navigator !== 'undefined' &&
  /AppleWebKit/.test(navigator.userAgent) &&
  !isBlink;

export { hiddenInputSizeTests } from './hiddenInputSizeTests';

export { dialogRootSharedTests } from './dialogRootSharedTests';
export { popupListConformanceTests } from './popupListConformanceTests';
