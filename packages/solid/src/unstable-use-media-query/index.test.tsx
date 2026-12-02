import { describe, it, expect } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { useMediaQuery } from '.';

function createMatchMedia(initialMatches: boolean) {
  const listeners = new Set<() => void>();
  const mediaQueryList = {
    matches: initialMatches,
    addEventListener: vi.fn((_type: string, listener: () => void) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: () => void) => {
      listeners.delete(listener);
    }),
  };
  const matchMedia = vi.fn(() => mediaQueryList) as unknown as typeof window.matchMedia;

  return {
    matchMedia,
    listeners,
    setMatches(matches: boolean) {
      mediaQueryList.matches = matches;
      listeners.forEach((listener) => listener());
    },
  };
}

// The server-snapshot tests (`ssrMatchMedia`, `noSsr`) are not ported: the Solid port has no
// server rendering/hydration pass.
describe('useMediaQuery', () => {
  function Test(props: { query: string; options: useMediaQuery.Options }) {
    const matches = useMediaQuery(props.query, props.options);
    return <span data-testid="result">{String(matches())}</span>;
  }

  it('returns defaultMatches when matchMedia is unavailable', () => {
    render(() => <Test query="(min-width: 600px)" options={{ matchMedia: null! }} />);
    flush();

    expect(screen.getByTestId('result')).toHaveTextContent('false');

    render(() => (
      <Test query="(min-width: 600px)" options={{ matchMedia: null!, defaultMatches: true }} />
    ));
    flush();

    expect(screen.getAllByTestId('result')[1]).toHaveTextContent('true');
  });

  it('subscribes to the provided matchMedia and updates on change', () => {
    const media = createMatchMedia(false);

    const { unmount } = render(() => (
      <Test query="@media (min-width: 600px)" options={{ matchMedia: media.matchMedia }} />
    ));
    flush();

    expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 600px)');
    expect(screen.getByTestId('result')).toHaveTextContent('false');

    media.setMatches(true);
    flush();

    expect(screen.getByTestId('result')).toHaveTextContent('true');

    unmount();

    expect(media.listeners.size).toBe(0);
  });
});
