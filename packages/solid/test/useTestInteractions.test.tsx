import { vi, expect, describe, it } from 'vitest';
import { useTestInteractions } from './useTestInteractions';
import { FOCUSABLE_ATTRIBUTE } from '../src/utils/popups/constants';

describe('useTestInteractions', () => {
  it('correctly merges functions', () => {
    const firstInteractionOnClick = vi.fn();
    const secondInteractionOnClick = vi.fn();
    const secondInteractionOnKeyDown = vi.fn();
    const userOnClick = vi.fn();

    const { getReferenceProps } = useTestInteractions([
      { reference: { onClick: firstInteractionOnClick } },
      {
        reference: {
          onClick: secondInteractionOnClick,
          onKeyDown: secondInteractionOnKeyDown,
        },
      },
    ]);

    const { onClick, onKeyDown } = getReferenceProps({ onClick: userOnClick });

    // @ts-expect-error The prop getter returns unknown values; these supplied handlers are callable.
    onClick();
    // @ts-expect-error The prop getter returns unknown values; these supplied handlers are callable.
    onKeyDown();

    expect(firstInteractionOnClick).toHaveBeenCalledTimes(1);
    expect(secondInteractionOnClick).toHaveBeenCalledTimes(1);
    expect(userOnClick).toHaveBeenCalledTimes(1);
    expect(secondInteractionOnKeyDown).toHaveBeenCalledTimes(1);
  });

  it('does not error with undefined user supplied functions', () => {
    const { getReferenceProps } = useTestInteractions([{ reference: { onClick() {} } }]);
    expect(() =>
      // @ts-expect-error The prop getter returns unknown values; the interaction supplies a callable onClick.
      getReferenceProps({ onClick: undefined }).onClick(),
    ).not.toThrowError();
  });

  it('does not break props that start with `on`', () => {
    const { getReferenceProps } = useTestInteractions([]);

    const props = getReferenceProps({
      onlyShowVotes: true,
      onyx: () => {},
    });

    expect(props.onlyShowVotes).toBe(true);
    expect(typeof props.onyx).toBe('function');
  });

  it('does not break props that return values', () => {
    const { getReferenceProps } = useTestInteractions([]);

    const props = getReferenceProps({
      onyx: () => 'returned value',
    });

    // @ts-expect-error The prop getter returns unknown values; the supplied onyx callback is callable.
    expect(props.onyx()).toBe('returned value');
  });

  it('adds focusable props to floating elements', () => {
    const { getFloatingProps } = useTestInteractions([]);
    const props = getFloatingProps();

    expect(props.tabindex).toBe(-1);
    expect(props[FOCUSABLE_ATTRIBUTE]).toBe('');
  });

  it('strips active and selected from item props passed to item callbacks', () => {
    const item = vi.fn((props: { active?: boolean; selected?: boolean }) => ({
      role: 'option' as const,
      tabindex: props.active ? 0 : -1,
      'aria-selected': props.selected ? ('true' as const) : ('false' as const),
    }));

    const { getItemProps } = useTestInteractions([{ item }]);
    const props = getItemProps({ active: true, selected: true });

    expect(item).toHaveBeenCalledWith({ active: true, selected: true });
    expect(props.active).toBeUndefined();
    expect(props.selected).toBeUndefined();
    expect(props.role).toBe('option');
    expect(props.tabindex).toBe(0);
    expect(props['aria-selected']).toBe('true');
  });

  // React rerender/useEffect dependency identity has no Solid counterpart: these getters
  // are allocated once when the owning Solid component is initialized.
  it.todo('prop getters are memoized (React rerender identity)');
});
