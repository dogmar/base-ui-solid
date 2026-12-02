import { describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@solidjs/testing-library';
import { ListboxSeparator } from './ListboxSeparator';

describe('<ListboxSeparator />', () => {
  it('has role="presentation" and defaults to horizontal', () => {
    render(() => <ListboxSeparator data-testid="separator" />);

    const separator = screen.getByTestId('separator');
    expect(separator).toHaveAttribute('role', 'presentation');
    expect(separator).toHaveAttribute('data-orientation', 'horizontal');
    expect(separator).not.toHaveAttribute('aria-orientation');
  });

  describe('prop: orientation', () => {
    it.each([{ orientation: 'horizontal' as const }, { orientation: 'vertical' as const }])(
      'sets data-orientation to $orientation',
      async ({ orientation }) => {
        render(() => <ListboxSeparator orientation={orientation} data-testid="separator" />);

        const separator = screen.getByTestId('separator');
        expect(separator).toHaveAttribute('data-orientation', orientation);
        expect(separator).not.toHaveAttribute('aria-orientation');
      },
    );
  });

  describeConformance(
    (props) => <ListboxSeparator {...props} />,
    () => ({
      render,
      refInstanceof: window.HTMLDivElement,
    }),
  );
});
