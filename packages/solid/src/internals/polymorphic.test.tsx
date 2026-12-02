import { render } from '@solidjs/testing-library';
import { Toolbar } from '../toolbar';
import { Menu } from '../menu';
import { Separator } from '../separator';

// Type-level checks for `render="tag"` (run by `pnpm typescript`); the runtime test only renders
// the same JSX so the file is not empty for vitest.
function TypedUsage() {
  return (
    <Toolbar.Root>
      {/* An anchor's attributes are accepted once `render="a"` names the tag. */}
      <Toolbar.Button render="a" href="/docs" target="_blank">
        Docs
      </Toolbar.Button>
      {/* @ts-expect-error `href` is not a button attribute. */}
      <Toolbar.Button href="/docs">Docs</Toolbar.Button>
      {/* The part's own props keep their typing on another tag. */}
      <Toolbar.Button render="a" href="/docs" disabled focusableWhenDisabled>
        Docs
      </Toolbar.Button>
      {/* @ts-expect-error `render` must name an intrinsic element. */}
      <Toolbar.Button render="not-a-tag">Docs</Toolbar.Button>
      <Separator render="hr" class="rule" />
      <Menu.Root>
        <Menu.Trigger render="span">Open</Menu.Trigger>
      </Menu.Root>
    </Toolbar.Root>
  );
}

describe('polymorphic render typing', () => {
  it('renders the typed usage', () => {
    const { container } = render(() => <TypedUsage />);
    expect(container.querySelector('a[href="/docs"]')).not.toBe(null);
    expect(container.querySelector('hr.rule')).not.toBe(null);
  });
});
