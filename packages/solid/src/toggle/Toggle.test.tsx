import { createRenderer , act , describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { screen, render } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Toggle } from '.';

describe('<Toggle />', () => {
  it('renders a button with type="button" and aria-pressed', () => {
    render(() => <Toggle />);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles pressed state on click (uncontrolled)', async () => {
    const onPressedChange = vi.fn();
    render(() => <Toggle onPressedChange={onPressedChange} />);
    const button = screen.getByRole('button');

    await userEvent.click(button);
    flush();
    expect(onPressedChange).toHaveBeenCalledTimes(1);
    expect(onPressedChange.mock.calls[0][0]).toBe(true);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('data-pressed');

    await userEvent.click(button);
    flush();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).not.toHaveAttribute('data-pressed');
  });

  it('respects the controlled pressed prop', async () => {
    const [pressed, setPressed] = createSignal(false);
    render(() => <Toggle pressed={pressed()} />);
    const button = screen.getByRole('button');

    await userEvent.click(button);
    flush();
    // Controlled: does not change without parent update.
    expect(button).toHaveAttribute('aria-pressed', 'false');

    setPressed(true);
    flush();
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('supports defaultPressed', () => {
    render(() => <Toggle defaultPressed />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  });

  it('cancelling eventDetails prevents state change', async () => {
    render(() => <Toggle onPressedChange={(_pressed, details) => details.cancel()} />);
    const button = screen.getByRole('button');
    await userEvent.click(button);
    flush();
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('does not react when disabled', async () => {
    const onPressedChange = vi.fn();
    render(() => <Toggle disabled onPressedChange={onPressedChange} />);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
  });

  it('renders as a non-native button via nativeButton={false}', () => {
    render(() => <Toggle nativeButton={false} render={(props) => <div {...props} />} />);
    const button = screen.getByRole('button');
    expect(button.tagName).toBe('DIV');
    expect(button).toHaveAttribute('role', 'button');
    expect(button).toHaveAttribute('tabindex', '0');
  });

  it('activates with keyboard on non-native buttons', async () => {
    const onPressedChange = vi.fn();
    render(() => (
      <Toggle
        nativeButton={false}
        onPressedChange={onPressedChange}
        render={(props) => <div {...props} />}
      />
    ));
    const button = screen.getByRole('button');
    (button as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    flush();
    expect(onPressedChange).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  describeConformance(
    (props) => <Toggle {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
      render,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  describe('pressed state', () => {
    it('uncontrolled', async () => {
      await renderUpstream(() => <Toggle defaultPressed={false} />);

      const button = screen.getByRole('button');

      expect(button).toHaveAttribute('aria-pressed', 'false');
      await act(async () => {
        button.click();
      });

      expect(button).toHaveAttribute('aria-pressed', 'true');

      await act(async () => {
        button.click();
      });

      expect(button).toHaveAttribute('aria-pressed', 'false');
    });
  });

  describe('prop: onPressedChange', () => {
    it('is called when the pressed state changes', async () => {
      const handlePressed = vi.fn();

      await renderUpstream(() => <Toggle defaultPressed={false} onPressedChange={handlePressed} />);

      const button = screen.getByRole('button');

      await act(async () => {
        button.click();
      });

      expect(handlePressed.mock.calls.length).toBe(1);
      expect(handlePressed.mock.calls[0][0]).toBe(true);
    });
  

    it('does not change the pressed state when the event is canceled', async () => {
      await renderUpstream(() => (
        <Toggle
          defaultPressed={false}
          onPressedChange={(_pressed, eventDetails) => {
            eventDetails.cancel();
          }}
        />
      ));

      const button = screen.getByRole('button');

      await act(async () => {
        button.click();
      });

      expect(button).toHaveAttribute('aria-pressed', 'false');
    });
  
});

  

  describe('prop: disabled', () => {
    it('disables the component', async () => {
      const handlePressed = vi.fn();
      await renderUpstream(() => <Toggle disabled onPressedChange={handlePressed} />);

      const button = screen.getByRole('button');

      expect(button).toHaveAttribute('disabled');
      expect(button).toHaveAttribute('data-disabled');
      expect(button).toHaveAttribute('aria-pressed', 'false');

      await act(async () => {
        button.click();
      });

      expect(handlePressed.mock.calls.length).toBe(0);
      expect(button).toHaveAttribute('aria-pressed', 'false');
    });
  });
});
