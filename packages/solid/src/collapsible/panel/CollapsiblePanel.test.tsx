import { describeConformance } from '#test-utils';
import { describe, beforeEach, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { reset as resetLogs } from '../../base-utils/warn';
import { Collapsible } from '..';
import { REASONS } from '../../internals/reasons';

const PANEL_CONTENT = 'This is panel content';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function fireBeforeMatch(element: Element) {
  fireEvent(
    element,
    new window.Event('beforematch', {
      bubbles: true,
      cancelable: false,
    }),
  );
}

describe('<Collapsible.Panel />', () => {
  beforeEach(() => {
    resetLogs();
  });

  it('warns when hiddenUntilFound overrides keepMounted={false}', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Panel hiddenUntilFound keepMounted={false}>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      expect(warnSpy).toHaveBeenCalledWith(
        'Base UI: The `keepMounted={false}` prop on `Collapsible.Panel` is ignored when `hiddenUntilFound` is enabled, since the panel must remain mounted while closed.',
      );
      expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found');
    } finally {
      warnSpy.mockRestore();
    }
  });

  describe('prop: keepMounted', () => {
    it('does not unmount the panel when true', async () => {
      function App() {
        const [open, setOpen] = createSignal(false);
        return (
          <Collapsible.Root open={open()} onOpenChange={setOpen}>
            <Collapsible.Trigger />
            <Collapsible.Panel keepMounted>{PANEL_CONTENT}</Collapsible.Panel>
          </Collapsible.Root>
        );
      }

      render(() => <App />);
      await settle();

      const trigger = screen.getByRole('button');

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText(PANEL_CONTENT)).not.toBe(null);
      expect(screen.queryByText(PANEL_CONTENT)).not.toBeVisible();
      expect(screen.queryByText(PANEL_CONTENT)).toHaveAttribute('data-closed');

      await userEvent.click(trigger);
      await settle();

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger.getAttribute('aria-controls')).toBe(
        screen.queryByText(PANEL_CONTENT)?.getAttribute('id'),
      );
      expect(screen.queryByText(PANEL_CONTENT)).toBeVisible();
      expect(screen.queryByText(PANEL_CONTENT)).toHaveAttribute('data-open');
      expect(trigger).toHaveAttribute('data-panel-open');

      await userEvent.click(trigger);
      await settle();

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger.getAttribute('aria-controls')).toBe(null);
      await waitFor(() => {
        expect(screen.queryByText(PANEL_CONTENT)).not.toBeVisible();
      });
      expect(screen.queryByText(PANEL_CONTENT)).toHaveAttribute('data-closed');
    });
  });

  describe('prop: hiddenUntilFound', () => {
    it('uses `hidden="until-found"` to hide panel when true', async () => {
      render(() => (
        <Collapsible.Root defaultOpen={false}>
          <Collapsible.Trigger />
          <Collapsible.Panel hiddenUntilFound keepMounted>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      const panel = screen.getByText(PANEL_CONTENT);

      expect(panel.getAttribute('hidden')).toBe('until-found');
    });

    it('opens when a beforematch event fires on the panel', async () => {
      const handleOpenChange = vi.fn();

      render(() => (
        <Collapsible.Root defaultOpen={false} onOpenChange={handleOpenChange}>
          <Collapsible.Trigger />
          <Collapsible.Panel hiddenUntilFound keepMounted>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      const panel = screen.getByText(PANEL_CONTENT);

      fireBeforeMatch(panel);
      await settle();

      expect(handleOpenChange.mock.calls.length).toBe(1);
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.none);
      expect(panel).toHaveAttribute('data-open');
    });

    it('does not open when the beforematch open is canceled', async () => {
      const handleOpenChange = vi.fn(
        (nextOpen: boolean, eventDetails: Collapsible.Root.ChangeEventDetails) => {
          if (eventDetails.reason === REASONS.none) {
            eventDetails.cancel();
          }
        },
      );

      render(() => (
        <Collapsible.Root defaultOpen={false} onOpenChange={handleOpenChange}>
          <Collapsible.Trigger>Trigger</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound keepMounted>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      const trigger = screen.getByRole('button', { name: 'Trigger' });
      const panel = screen.getByText(PANEL_CONTENT);

      fireBeforeMatch(panel);
      // The browser drops `hidden` as part of revealing the match, regardless of
      // what the event handler decided.
      panel.removeAttribute('hidden');
      await settle();

      expect(handleOpenChange).toHaveBeenCalledOnce();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(panel).toHaveAttribute('data-closed');
      // A canceled reveal must leave the collapsed styles in place.
      expect(panel).toHaveAttribute('data-starting-style');

      // A canceled reveal must also stay hidden and searchable.
      await waitFor(() => {
        expect(panel).toHaveAttribute('hidden', 'until-found');
      });
    });

    it('drops the collapsed starting styles while beforematch is being dispatched', async () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Trigger</Collapsible.Trigger>
          <Collapsible.Panel data-testid="panel" hiddenUntilFound>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      const panel = screen.getByTestId('panel');

      expect(panel).toHaveAttribute('data-starting-style');

      let startingStyleWhenRevealed: boolean | undefined;

      // Registered after the component's own listener, so this observes the panel
      // from where the browser does: the same task, once `beforematch` handling is
      // done. A panel still holding its collapsed starting styles measures as zero-sized.
      panel.addEventListener('beforematch', () => {
        startingStyleWhenRevealed = panel.hasAttribute('data-starting-style');
      });

      fireBeforeMatch(panel);

      expect(startingStyleWhenRevealed).toBe(false);
    });

    it('re-collapses the panel when the open state never arrives', async () => {
      const [open, setOpen] = createSignal(false);

      render(() => (
        <Collapsible.Root
          open={open()}
          onOpenChange={(nextOpen, eventDetails) => {
            // Opts out of find-in-page reveals while still honoring the trigger.
            if (eventDetails.reason === REASONS.none) {
              return;
            }

            setOpen(nextOpen);
          }}
        >
          <Collapsible.Trigger>Trigger</Collapsible.Trigger>
          <Collapsible.Panel data-testid="panel" hiddenUntilFound>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ));
      await settle();

      const panel = screen.getByTestId('panel');

      expect(panel).toHaveAttribute('data-starting-style');

      fireBeforeMatch(panel);
      // The browser drops `hidden` as part of revealing the match.
      panel.removeAttribute('hidden');
      await settle();

      expect(panel).not.toHaveAttribute('data-starting-style');

      // The reactive bindings do not change while the panel stays closed, so they cannot
      // restore the collapsed styles or the `hidden` state on their own.
      await waitFor(() => {
        expect(panel).toHaveAttribute('hidden', 'until-found');
      });
      expect(panel).toHaveAttribute('data-starting-style');

      await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));
      await settle();

      expect(panel).toHaveAttribute('data-open');
    });
  });

  describe('prop: id', () => {
    it('applies the custom id to the panel element', async () => {
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Panel id="custom-id" data-testid="panel" />
        </Collapsible.Root>
      ));
      await settle();

      expect(screen.getByTestId('panel')).toHaveAttribute('id', 'custom-id');
    });
  });

  describe('state callbacks', () => {
    it('exposes transitionStatus in the panel state', async () => {
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Panel
            data-testid="panel"
            className={(state) => `status-${state.transitionStatus ?? 'none'}`}
          />
        </Collapsible.Root>
      ));
      await settle();

      const panel = screen.getByTestId('panel');
      // With `enableIdleState`, an initially open panel reports `idle`.
      expect(panel.className).toContain('status-idle');
    });
  });

  describeConformance(
    (props) => <Collapsible.Panel {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) => {
        return render(() => <Collapsible.Root defaultOpen>{node()}</Collapsible.Root>);
      },
    }),
  );
});
