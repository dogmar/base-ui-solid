import type { JSX } from '@solidjs/web';
import { expect, describe, it } from 'vitest';
import { resolveRenderedAriaLabel } from './resolveRenderedAriaLabel';

describe('resolveRenderedAriaLabel', () => {
  it('returns undefined when nothing is given', () => {
    expect(resolveRenderedAriaLabel({})).toBe(undefined);
  });
  it('uses the aria-label prop', () => {
    expect(resolveRenderedAriaLabel({ 'aria-label': 'Prop' })).toBe('Prop');
  });
  it('uses the aria-label passed directly alongside render', () => {
    expect(resolveRenderedAriaLabel({ 'aria-label': 'Rendered', render: 'span' })).toBe('Rendered');
  });
  it('treats an undefined aria-label as no aria-label', () => {
    expect(resolveRenderedAriaLabel({ 'aria-label': undefined, render: 'span' })).toBe(undefined);
  });
  // Deliberately omitted: "reads a server-created render element's aria-label".
  // React.lazy Server Component payload inspection has no Solid counterpart.
  it('ignores a render element that does not set an aria-label', () => {
    expect(resolveRenderedAriaLabel({ 'aria-label': 'Prop', render: 'span' })).toBe('Prop');
  });
  it('cannot see an aria-label applied by a render function', () => {
    expect(
      resolveRenderedAriaLabel({
        render: (props: JSX.HTMLAttributes<HTMLSpanElement>) => (
          <span {...props} aria-label="Rendered" />
        ),
      }),
    ).toBe(undefined);
  });
});
