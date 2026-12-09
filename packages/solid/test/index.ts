export { mockRuntimeLocale } from './mockRuntimeLocale';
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

export { hiddenInputTypeTests } from './hiddenInputTypeTests';
export { hiddenInputSizeTests } from './hiddenInputSizeTests';

export { dialogRootSharedTests } from './dialogRootSharedTests';
export { popupListConformanceTests } from './popupListConformanceTests';

export { createClipboardData } from './createClipboardData';

export { popupFocusPropsTests } from './popupFocusPropsTests';
export { wait, waitSingleFrame } from './wait';
export { collectGarbage } from './collectGarbage';

export { positionerConformanceTests } from './positionerConformanceTests';
export { waitForPositioned } from './waitForPositioned';
export { captureRenderError } from './captureRenderError';

export * from './viewportConformanceTests';

export * from './popupConformanceTests';

export * from './portalConformanceTests';

export * from './detachedTriggersConformanceTests';

export * from './renderWithProps';

export * from './resetBrowserPointer';

export * from './useTestInteractions';

export { isScrollLocked } from './scrollLock';

export { filterablePopupConformanceTests } from './filterablePopupConformanceTests';

export { createFormDataSpy } from './formData';
