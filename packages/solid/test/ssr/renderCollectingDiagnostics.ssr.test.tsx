import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { renderCollectingDiagnostics } from './renderCollectingDiagnostics';

// Kept in its own file: Solid reports each diagnostic category once per module instance, so this
// deliberate write would otherwise hide a real one in `components.ssr.test.tsx`.
describe('renderCollectingDiagnostics', () => {
  it('collects a signal written during server render', () => {
    function WritesDuringRender() {
      const [value, setValue] = createSignal(0);
      setValue(1);
      return <span>{value()}</span>;
    }
    const { diagnostics } = renderCollectingDiagnostics(() => <WritesDuringRender />);
    expect(diagnostics.join('\n')).toContain('[SERVER_WRITE]');
  });
});
