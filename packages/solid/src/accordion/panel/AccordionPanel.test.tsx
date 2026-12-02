import { createRenderer, describeConformance, isJSDOM } from '#test-utils';
import { describe, beforeEach, it, expect } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { reset as resetLogs } from '../../base-utils/warn';
import { Accordion } from '..';

const PANEL_CONTENT = 'This is panel content';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Accordion.Panel />', () => {
  const { render: renderPanel } = createRenderer();
  beforeEach(() => {
    resetLogs();
  });

  it('warns when a panel enables hiddenUntilFound and disables keepMounted', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      render(() => (
        <Accordion.Root>
          <Accordion.Item>
            <Accordion.Panel hiddenUntilFound keepMounted={false}>
              {PANEL_CONTENT}
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ));
      await settle();

      expect(warnSpy).toHaveBeenCalledWith(
        'Base UI: The `keepMounted={false}` prop on an `Accordion.Panel` is ignored when `hiddenUntilFound` is enabled on the panel or root, since the panel must remain mounted while closed.',
      );
      expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('passes root keepMounted to closed panels', async () => {
    render(() => (
      <Accordion.Root keepMounted>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ));
    await settle();

    expect(screen.getByText(PANEL_CONTENT)).toHaveAttribute('hidden');
  });

  it('passes root hiddenUntilFound to closed panels and allows panel overrides', async () => {
    render(() => (
      <Accordion.Root hiddenUntilFound keepMounted>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger 1</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value={1}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger 2</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel hiddenUntilFound={false} keepMounted={false}>
            Overridden panel
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ));
    await settle();

    expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found');
    expect(screen.queryByText('Overridden panel')).toBe(null);
  });

  describe('server-side rendering', () => {
    it('suppresses the initial keyframe animation from inline styles when rendered open', () => {
      createHydrationContainer('AnimatedOpenAccordion');
      const panel = screen.getByTestId('panel');
      expect(panel.style.animationName).toBe('none');
      expect(panel.style.animationDuration).toBe('100ms');
    });
  });

  describe.skipIf(isJSDOM)('CSS transitions', () => {
    it('keeps the closing panel visible until its exit transition completes when switching items', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      const { user } = await renderPanel(() => (
        <>
          <style>{`
            .transition-test-panel {
              overflow: hidden;
              height: var(--accordion-panel-height);
              transition: height 300ms linear;
            }

            .transition-test-panel[data-starting-style],
            .transition-test-panel[data-ending-style] {
              height: 0;
            }
          `}</style>

          <Accordion.Root defaultValue={[0]} multiple={false}>
            <Accordion.Item value={0}>
              <Accordion.Header>
                <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel className="transition-test-panel" data-testid="panel-1" keepMounted>
                First panel
              </Accordion.Panel>
            </Accordion.Item>

            <Accordion.Item value={1}>
              <Accordion.Header>
                <Accordion.Trigger>Trigger 2</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel className="transition-test-panel" data-testid="panel-2" keepMounted>
                Second panel
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </>
      ));

      const trigger2 = screen.getByRole('button', { name: 'Trigger 2' });
      const panel1 = screen.getByTestId('panel-1');
      const panel2 = screen.getByTestId('panel-2');

      await waitFor(() => {
        expect(panel1.style.getPropertyValue('--accordion-panel-height')).toBe('auto');
      });
      expect(panel1).toHaveAttribute('data-open');

      await user.click(trigger2);

      // The closing panel's mid-transition state is transient, so capture it in one snapshot.
      await waitFor(() => {
        expect({
          panel1EndingStyle: panel1.hasAttribute('data-ending-style'),
          panel1Hidden: panel1.hasAttribute('hidden'),
          panel1HeightInPx: /px$/.test(panel1.style.getPropertyValue('--accordion-panel-height')),
          panel2Open: panel2.hasAttribute('data-open'),
        }).toEqual({
          panel1EndingStyle: true,
          panel1Hidden: false,
          panel1HeightInPx: true,
          panel2Open: true,
        });
      });

      await waitFor(() => {
        expect(panel1).toHaveAttribute('hidden');
      });
      expect(panel2).not.toHaveAttribute('hidden');
    });
  });

  describe('React.Activity', () => {
    // React.Activity can hide the panel while preserving its DOM and disconnecting its effects.
    it.todo(
      'does not replay open keyframe animations from inline styles when revealing a panel opened by the user',
    );
  });

  describeConformance(
    (props) => <Accordion.Panel keepMounted {...props} />,
    () => ({
      render: (node) =>
        render(() => (
          <Accordion.Root>
            <Accordion.Item>{node()}</Accordion.Item>
          </Accordion.Root>
        )),
      refInstanceof: window.HTMLDivElement,
    }),
  );
});
