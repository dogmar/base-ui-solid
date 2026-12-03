import { flush } from 'solid-js';

export async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

export function act<T>(callback: () => Promise<T>): Promise<T>;
export function act<T>(callback: () => T): T;
export function act<T>(callback: () => T | Promise<T>): T | Promise<T> {
  const result = callback();
  if (result instanceof Promise) {
    return result.then(async (value) => {
      await flushMicrotasks();
      return value;
    });
  }
  flush();
  return result;
}

/**
 * Waits for the specified number of milliseconds.
 */
export async function wait(ms: number) {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Waits for a single animation frame.
 */
export async function waitSingleFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}
