import { vi, describe, it, expect } from 'vitest';
import { createRenderer, act, describeConformance } from '#test-utils';
import { createSignal, flush } from 'solid-js';
import { screen, render } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import type { HTMLProps } from '../internals/types';
import { ToggleGroup } from '../toggle-group/ToggleGroup';
import { Toggle } from '.';

describe('<Toggle />', () => {
  const { render: renderUpstream } = createRenderer();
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

    it('controlled', async () => {
      function App() {
        const [pressed, setPressed] = createSignal(false);
        return (
          <div>
            <input type="checkbox" checked={pressed()} onChange={() => setPressed(!pressed())} />
            <Toggle pressed={pressed()} />;
          </div>
        );
      }

      await renderUpstream(() => <App />);
      const checkbox = screen.getByRole('checkbox');
      const button = screen.getByRole('button');

      expect(button).toHaveAttribute('aria-pressed', 'false');
      await act(async () => {
        checkbox.click();
      });

      expect(button).toHaveAttribute('aria-pressed', 'true');

      await act(async () => {
        checkbox.click();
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

    it('canceling in a grouped Toggle prevents the group value from changing', async () => {
      const onValueChange = vi.fn();

      await renderUpstream(() => (
        <ToggleGroup onValueChange={onValueChange}>
          <Toggle
            value="one"
            onPressedChange={(_pressed, eventDetails) => {
              eventDetails.cancel();
            }}
          />
          <Toggle value="two" />
        </ToggleGroup>
      ));

      const [button1] = screen.getAllByRole('button');

      await act(async () => {
        button1.click();
      });

      expect(button1).toHaveAttribute('aria-pressed', 'false');
      expect(onValueChange.mock.calls.length).toBe(0);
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

  describe('prop: render', () => {
    it('should pass composite props', async () => {
      const renderSpy = vi.fn();

      function ToggleRenderComponent(props: { renderProps: HTMLProps<HTMLButtonElement> }) {
        renderSpy(props.renderProps);
        return <button type="button" {...props.renderProps} />;
      }

      await renderUpstream(() => (
        <ToggleGroup defaultValue={['left']}>
          <Toggle value="left" render={(props) => <ToggleRenderComponent renderProps={props} />} />
        </ToggleGroup>
      ));

      expect(renderSpy.mock.lastCall?.[0]).toHaveProperty('tabindex', 0);
    });
  });
});
