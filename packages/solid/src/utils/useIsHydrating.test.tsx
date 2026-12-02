import { describe, it, expect } from 'vitest';
import { screen } from '@solidjs/testing-library';
import { createRenderer } from '#test-utils';
import { HydrationProbe } from '../../test/hydration/fixtures';
import { createHydrationContainer } from '../../test/hydration/createContainer';

describe('useIsHydrating', () => {
  const { render } = createRenderer();
  it('returns false for client-only mounts', async () => {
    await render(() => <HydrationProbe />);
    expect(screen.getByTestId('value')).toHaveTextContent('false');
  });
  it('returns true before hydration for server-rendered markup', () => {
    const container = createHydrationContainer('HydrationProbe');
    expect(screen.getByTestId('value')).toHaveTextContent('true');
    container.remove();
  });
  it('switches to false after hydration completes', async () => {
    const container = createHydrationContainer('HydrationProbe');
    const value = screen.getByTestId('value');
    expect(value).toHaveTextContent('true');
    await render(() => <HydrationProbe />, { container, hydrate: true });
    expect(screen.getByTestId('value')).toBe(value);
    expect(value).toHaveTextContent('false');
  });
});
