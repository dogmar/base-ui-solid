import { describe } from 'vitest';

// The upstream TemporalAdapterDateFns API and date/calendar components are not
// implemented in Solid. Port this suite together with that adapter, including
// the shared describeGregorianAdapter suite; do not silently treat it as covered.
describe.todo('TemporalAdapterDateFns: upstream suite awaits the Solid adapter');
