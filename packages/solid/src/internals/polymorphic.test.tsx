import { render, screen } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import { Toolbar } from '../toolbar';
import { Menu } from '../menu';
import { Separator } from '../separator';
import { AlertDialog } from '../alert-dialog';
import { Autocomplete } from '../autocomplete';
import { ContextMenu } from '../context-menu';
import { Drawer } from '../drawer';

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
    render(() => <TypedUsage />);
    expect(screen.getByText('Docs', { selector: 'a[target="_blank"]' })).toHaveAttribute(
      'href',
      '/docs',
    );
    expect(screen.getByRole('separator').tagName).toBe('HR');
    expect(screen.getByRole('separator')).toHaveClass('rule');
  });
});

// Compile-only fixtures: these parts require distinct popup contexts at runtime.
export function TypedAliasUsage() {
  return [
    <AlertDialog.Trigger render="a" href="/alert" payload={{ id: 1 }} />,
    <AlertDialog.Title render="label" for="alert" />,
    <Autocomplete.Trigger render="a" href="/autocomplete" />,
    <Autocomplete.InputGroup render="fieldset" name="search" />,
    <Autocomplete.Item render="a" href="/item" value="item" />,
    <Autocomplete.Separator render="hr" />,
    <Autocomplete.Input render="textarea" rows={3} />,
    <ContextMenu.Item render="a" href="/context" />,
    <ContextMenu.Positioner render="section" side="bottom" />,
    <ContextMenu.Separator render="hr" />,
    <Drawer.Close render="a" href="/close" disabled />,
    <Drawer.Description render="label" for="drawer" />,
    <Drawer.Title render="label" for="drawer" />,
    <Drawer.Trigger render="a" href="/drawer" payload={{ id: 1 }} />,
    <Drawer.Portal render="section" keepMounted />,
    /* @ts-expect-error An alias must still reject attributes absent from its default tag. */
    <AlertDialog.Trigger href="/alert" />,
    /* @ts-expect-error Preserve the alias's own prop types on another tag. */
    <Drawer.Close render="a" disabled="yes" />,
    /* @ts-expect-error Preserve explicitly supplied payload types. */
    <AlertDialog.Trigger<number> payload="wrong" />,
    /* @ts-expect-error Preserve explicitly supplied payload types. */
    <Drawer.Trigger<number> payload="wrong" />,
  ];
}

export function TypedConditionalTagUsage(nativeButton: boolean) {
  return (
    <Toolbar.Button render={nativeButton ? 'button' : 'span'} nativeButton={nativeButton} disabled>
      Save
    </Toolbar.Button>
  );
}
