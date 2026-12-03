import { Autocomplete } from '@base-ui/solid/autocomplete';
import { Combobox } from '@base-ui/solid/combobox';
import { Select } from '@base-ui/solid/select';
import { createRenderer, describeConformance } from '#test-utils';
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

  const { render: renderUpstream } = createRenderer();

  describe.each([
    ['Autocomplete.Separator', Autocomplete.Separator],
    ['Combobox.Separator', Combobox.Separator],
    ['Select.Separator', Select.Separator],
  ] as const)('%s', (_, Separator) => {
    it('exposes the listbox separator behavior', async () => {
      await renderUpstream(() => <Separator data-testid="separator" />);

      const element = screen.getByTestId('separator');
      expect(element).toHaveAttribute('role', 'presentation');
      expect(element).toHaveAttribute('data-orientation', 'horizontal');
      expect(element).not.toHaveAttribute('aria-orientation');
    });
  });
});
