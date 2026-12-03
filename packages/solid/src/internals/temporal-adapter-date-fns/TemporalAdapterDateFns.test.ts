import { describe, it } from 'vitest';

// The upstream TemporalAdapterDateFns API and date/calendar components are not
// implemented in Solid. Port this suite together with that adapter, including
// the shared describeGregorianAdapter suite; do not silently treat it as covered.
describe('TemporalAdapterDateFns', () => {
  describe('date-only string parsing (UTC getters)', () => {
    it.todo('should preserve the date for date-only strings in a negative UTC offset');
    it.todo('should preserve the date for date-only strings in a named timezone');
    it.todo('should still use local getters for datetime strings');
  });
  describe('setTimezone duck typing', () => {
    it.todo('should use withTimeZone on non-TZDate objects that support it');
  });
  describe('isWeekend', () => {
    it.todo('should fall back to Saturday and Sunday when the locale code is invalid');
    it.todo('should read the week info once the engine supports it');
  });
});
