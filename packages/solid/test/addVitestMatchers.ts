import { expect } from 'vitest';
import { isInaccessible } from '@solidjs/testing-library';

declare module 'vitest' {
  interface Assertion {
    toBeInaccessible(): void;
    toHaveComputedStyle(expected: Record<string, string>): void;
  }
}

expect.extend({
  toBeInaccessible(received: HTMLElement) {
    const pass = isInaccessible(received);
    return {
      pass,
      message: () => `expected element ${this.isNot ? 'not ' : ''}to be inaccessible`,
    };
  },
  toHaveComputedStyle(received: HTMLElement, expected: Record<string, string>) {
    const style = received.ownerDocument.defaultView!.getComputedStyle(received);
    const actual = Object.fromEntries(
      Object.keys(expected).map((property) => [
        property,
        style.getPropertyValue(property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)),
      ]),
    );
    return {
      pass: this.equals(actual, expected),
      actual,
      expected,
      message: () =>
        `expected computed style ${this.isNot ? 'not ' : ''}to match ${JSON.stringify(expected)}`,
    };
  },
});
