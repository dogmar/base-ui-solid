import { describe, it, expect } from 'vitest';
import { callEventHandler } from './callEventHandler';

describe('callEventHandler', () => {
  it('calls a function handler with the event', () => {
    const handler = vi.fn();
    const event = new MouseEvent('click');

    callEventHandler<HTMLElement, MouseEvent>(handler, event);

    expect(handler).toHaveBeenCalledWith(event);
  });

  it('calls a bound handler with its data and the event', () => {
    const handler = vi.fn();
    const event = new MouseEvent('click');

    callEventHandler<HTMLElement, MouseEvent>([handler, 'data'], event);

    expect(handler).toHaveBeenCalledWith('data', event);
  });

  it('does nothing without a handler', () => {
    expect(() => callEventHandler(undefined, new MouseEvent('click'))).not.toThrow();
  });
});
