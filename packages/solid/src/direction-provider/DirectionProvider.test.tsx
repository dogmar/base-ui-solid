import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { screen, render } from '@solidjs/testing-library';
import { DirectionProvider, useDirection } from '.';
import type { TextDirection } from '.';

function DirectionProbe() {
  const direction = useDirection();
  return <span data-testid="direction">{direction()}</span>;
}

describe('<DirectionProvider />', () => {
  it('defaults useDirection to ltr outside a provider', () => {
    render(() => <DirectionProbe />);

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr');
  });

  it('provides the configured direction to descendants', () => {
    const [direction, setDirection] = createSignal<TextDirection>('rtl', { ownedWrite: true });
    render(() => (
      <DirectionProvider direction={direction()}>
        <DirectionProbe />
      </DirectionProvider>
    ));

    expect(screen.getByTestId('direction')).toHaveTextContent('rtl');

    setDirection('ltr');
    flush();

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr');
  });

  it('defaults to ltr when no direction is passed', () => {
    render(() => (
      <DirectionProvider>
        <DirectionProbe />
      </DirectionProvider>
    ));

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr');
  });
});
