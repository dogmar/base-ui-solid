import { createRenderer , describeConformance } from '#test-utils';
import { waitFor , fireEvent , screen, render } from '@solidjs/testing-library';
import { describe, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Button } from '.';

describe('<Button />', () => {
  it('renders a native button with type="button"', () => {
    render(() => <Button>Click</Button>);
    const button = screen.getByRole('button');
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('calls onClick when clicked', async () => {
    const onClick = vi.fn();
    render(() => <Button onClick={onClick}>Click</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not call onClick when disabled', async () => {
    const onClick = vi.fn();
    render(() => (
      <Button disabled onClick={onClick}>
        Click
      </Button>
    ));
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays focusable when focusableWhenDisabled is true', () => {
    render(() => (
      <Button disabled focusableWhenDisabled>
        Click
      </Button>
    ));
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    (button as HTMLElement).focus();
    expect(document.activeElement).toBe(button);
  });

  it('supports rendering as a non-native element', async () => {
    const onClick = vi.fn();
    render(() => (
      <Button nativeButton={false} onClick={onClick} render={(props) => <span {...props} />} />
    ));
    const button = screen.getByRole('button');
    expect(button.tagName).toBe('SPAN');
    expect(button).toHaveAttribute('tabindex', '0');
    (button as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  describeConformance(
    (props) => <Button {...props} />,
    () => ({
      render,
      refInstanceof: window.HTMLButtonElement,
      button: true,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  describe('prop: nativeButton', () => {
    it('custom link element: Space activates the link without scrolling the page', async () => {
      const handleClick = vi.fn();

      const { user } = await renderUpstream(() => (
        <Button nativeButton={false} render="a" href="#target" onClick={handleClick}>
          Go
        </Button>
      ));

      const link = screen.getByRole('button', { name: 'Go' });
      expect(link.tagName).toBe('A');

      await user.keyboard('[Tab]');
      expect(link).toHaveFocus();

      // `fireEvent` returns false when `preventDefault()` was called, i.e. no page scroll.
      expect(fireEvent.keyDown(link, { key: ' ' })).toBe(false);
      fireEvent.keyUp(link, { key: ' ' });

      expect(handleClick).toHaveBeenCalledTimes(1);
      await waitFor(() => {
        expect(window.location.hash).toBe('#target');
      });
    });
  

    it('custom element: applies button semantics and dispatches real clicks from keyboard activation', async () => {
      const handleClick = vi.fn();
      const handleRenderClick = vi.fn();
      const handleCaptureClick = vi.fn();
      const handleAncestorClick = vi.fn();

      const { user } = await renderUpstream(() => (
        <div onClick={handleAncestorClick}>
          <Button
            nativeButton={false}
            render="span"
            ref={(element) =>
              element?.addEventListener('click', handleCaptureClick, { capture: true })
            }
            onClick={(event) => {
              handleRenderClick(event);
              handleClick(event);
            }}
          >
            Save
          </Button>
        </div>
      ));

      const button = screen.getByRole('button', { name: 'Save' });

      expect(button.tagName).toBe('SPAN');
      expect(button).toHaveAttribute('role', 'button');
      expect(button).toHaveAttribute('tabindex', '0');

      await user.keyboard('[Tab]');
      expect(button).toHaveFocus();

      await user.keyboard('[Enter]');
      await user.keyboard('[Space]');

      expect(handleCaptureClick).toHaveBeenCalledTimes(2);
      expect(handleRenderClick).toHaveBeenCalledTimes(2);
      expect(handleClick).toHaveBeenCalledTimes(2);
      expect(handleAncestorClick).toHaveBeenCalledTimes(2);
    });
  

    it('custom element: keyboard activation clicks carry modifier key state', async () => {
      const handleClick = vi.fn();

      const { user } = await renderUpstream(() => (
        <Button nativeButton={false} render="span" onClick={handleClick}>
          Save
        </Button>
      ));

      const button = screen.getByRole('button', { name: 'Save' });

      await user.keyboard('[Tab]');
      expect(button).toHaveFocus();

      await user.keyboard('{Shift>}[Enter]{/Shift}');

      expect(handleClick).toHaveBeenCalledTimes(1);
      expect(handleClick.mock.calls[0][0].shiftKey).toBe(true);
    });
  
});

  

  
});
