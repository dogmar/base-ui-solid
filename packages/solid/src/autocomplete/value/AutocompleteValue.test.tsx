import { createRenderer } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Autocomplete } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Autocomplete.Value />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders the default input value', async () => {
    render(() => (
      <Autocomplete.Root items={['apple']} defaultValue="seed">
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value />
        </span>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('seed');
  });

  it('tracks the typed value', async () => {
    const user = userEvent.setup();
    render(() => (
      <Autocomplete.Root items={['apple']}>
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value />
        </span>
      </Autocomplete.Root>
    ));
    const input = screen.getByTestId('input');

    input.focus();
    await user.keyboard('abc');
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('abc');
  });

  it('renders static children over the value', async () => {
    render(() => (
      <Autocomplete.Root items={['apple']} defaultValue="seed">
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value>static</Autocomplete.Value>
        </span>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('static');
  });

  const { render: renderUpstream } = createRenderer();
  describe('prop: children', () => {
    it('renders current input value via function child', async () => {
      await renderUpstream(() => (
        <Autocomplete.Root defaultValue="hel">
          <Autocomplete.Trigger>
            <Autocomplete.Value>{(val) => <div data-testid="value">{val}</div>}</Autocomplete.Value>
          </Autocomplete.Trigger>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="hello">hello</Autocomplete.Item>
                  <Autocomplete.Item value="help">help</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      expect(screen.getByTestId('value')).toHaveTextContent('hel');
    });
  

    it('renders function child with empty string when no value typed', async () => {
      await renderUpstream(() => (
        <Autocomplete.Root>
          <Autocomplete.Value>
            {(val) => <div data-testid="value">{val === '' ? 'empty' : String(val)}</div>}
          </Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="a">a</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      expect(screen.getByTestId('value')).toHaveTextContent('empty');
    });
  

    it('overrides the display when children is a static ReactNode', async () => {
      await renderUpstream(() => (
        <Autocomplete.Root defaultValue="test-value">
          <Autocomplete.Value>Custom Display Text</Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="test-value">Test</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      expect(screen.getByText('Custom Display Text')).not.toBe(null);
    });
  

    it('renders complex ReactNode children', async () => {
      await renderUpstream(() => (
        <Autocomplete.Root defaultValue="test">
          <Autocomplete.Value>
            <span data-testid="complex">
              <strong>Bold</strong> and <em>italic</em> text
            </span>
          </Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="test">Test</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const element = screen.getByTestId('complex');
      expect(element.querySelector('strong')).toHaveTextContent('Bold');
      expect(element.querySelector('em')).toHaveTextContent('italic');
    });
  
});

  

  

  
});
