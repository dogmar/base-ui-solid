import { describe, expect, it, vi } from 'vitest';
import { renderToString } from '@solidjs/web';
import { useMediaQuery } from '.';

describe('useMediaQuery', () => {
  const query = '(min-width: 600px)';
  function Test(props: { options: useMediaQuery.Options }) {
    const matches = useMediaQuery(query, props.options);
    return <span>{String(matches())}</span>;
  }

  it('uses ssrMatchMedia for the server snapshot', () => {
    const ssrMatchMedia = vi.fn(() => ({ matches: true }));
    const view = renderToString(() => <Test options={{ ssrMatchMedia }} />);
    expect(ssrMatchMedia).toHaveBeenCalledWith(query);
    expect(view).toContain('>true</span>');
  });

  it('uses the client matchMedia result as the server snapshot when noSsr is set', () => {
    const matchMedia = vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia;
    expect(
      renderToString(() => <Test options={{ matchMedia, defaultMatches: false, noSsr: true }} />),
    ).toContain('>true</span>');
    expect(
      renderToString(() => <Test options={{ matchMedia, defaultMatches: false }} />),
    ).toContain('>false</span>');
  });
});
