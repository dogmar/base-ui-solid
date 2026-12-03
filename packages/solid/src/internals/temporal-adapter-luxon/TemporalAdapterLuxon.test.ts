import { describe, it } from 'vitest';

// The upstream TemporalAdapterLuxon API and date/calendar components are not
// implemented in Solid. Port this suite together with that adapter, including
// the shared describeGregorianAdapter suite; do not silently treat it as covered.
describe.todo('TemporalAdapterLuxon: upstream suite awaits the Solid adapter');

describe('TemporalAdapterLuxon', () => {
  describe('isWeekend', () => {
    // The Solid package does not implement the Luxon adapter.
    it.todo('should respect Settings.defaultWeekSettings');
  });
});
