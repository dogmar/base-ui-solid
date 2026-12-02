import { describe, it, expect } from 'vitest';
import { screen } from '@solidjs/testing-library';
import { createRenderer } from '#test-utils';
import { LocaleProbe } from '../../test/hydration/fixtures';
import { createHydrationContainer } from '../../test/hydration/createContainer';

describe('useFormatLocale', () => {
  const { render } = createRenderer();
  it('returns the runtime locale on the first client-only render', async () => {
    const locales: Array<Intl.LocalesArgument | undefined> = [];
    await render(() => <LocaleProbe onObserve={(value) => locales.push(value)} />);
    expect(locales).toEqual([undefined]);
  });
  it.each([
    {
      name: 'en-US until hydrated without a locale',
      locale: undefined,
      hydrated: undefined,
      fixture: 'DefaultLocale',
    },
    {
      name: 'the passed locale while hydrating',
      locale: 'fr-FR',
      hydrated: 'fr-FR',
      fixture: 'FrenchLocale',
    },
  ])('returns $name', async ({ locale, hydrated, fixture }) => {
    const container = createHydrationContainer(fixture);
    expect(screen.getByTestId('locale')).toHaveTextContent(locale ?? 'en-US');
    const locales: Array<Intl.LocalesArgument | undefined> = [];
    await render(() => <LocaleProbe locale={locale} onObserve={(value) => locales.push(value)} />, {
      container,
      hydrate: true,
    });
    expect(locales[0]).toBe(locale ?? 'en-US');
    expect(locales.at(-1)).toBe(hydrated);
  });
});
