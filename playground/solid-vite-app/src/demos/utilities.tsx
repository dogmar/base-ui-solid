import { createSignal } from 'solid-js';
import { Button } from '@base-ui/solid/button';
import { Switch } from '@base-ui/solid/switch';
import { Dialog } from '@base-ui/solid/dialog';
import { Menu } from '@base-ui/solid/menu';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import { CSPProvider } from '@base-ui/solid/csp-provider';
import { mergeProps } from '@base-ui/solid/merge-props';
import { useRender } from '@base-ui/solid/use-render';
import dialogStyles from 'docs/src/app/(docs)/react/components/dialog/demos/hero/css-modules/index.module.css';
import menuStyles from 'docs/src/app/(docs)/react/components/menu/demos/hero/css-modules/index.module.css';
import buttonStyles from 'docs/src/app/(docs)/react/components/button/demos/hero/css-modules/index.module.css';
import switchStyles from 'docs/src/app/(docs)/react/components/switch/demos/hero/css-modules/index.module.css';
import Tabs from './tabs';

export function Utilities() {
  const [rtl, setRtl] = createSignal(true);
  return (
    <div class="space-y-6">
      <p>
        DirectionProvider controls the tabs’ arrow-key direction. CSPProvider disables generated
        style elements; this example uses the demo CSS instead.
      </p>
      <Button class={buttonStyles.Button} onClick={() => setRtl(!rtl())}>
        Direction: {rtl() ? 'RTL' : 'LTR'}
      </Button>
      <CSPProvider disableStyleElements>
        <DirectionProvider direction={rtl() ? 'rtl' : 'ltr'}>
          <div dir={rtl() ? 'rtl' : 'ltr'}>
            <Tabs />
          </div>
        </DirectionProvider>
      </CSPProvider>
      <p>useRender creates a native button; mergeProps chains its two click handlers.</p>
      <MergedButton />
      <p>Public types are compile-time exports, so they have no standalone interactive example.</p>
    </div>
  );
}

function MergedButton() {
  const [count, setCount] = createSignal(0);
  return useRender({
    defaultTagName: 'button',
    props: mergeProps(
      { type: 'button', class: buttonStyles.Button, onClick: () => setCount((n) => n + 1) },
      {
        onClick: () => setCount((n) => n + 1),
        get children() {
          return `Two handlers: ${count()}`;
        },
      },
    ),
  });
}

export function InteractionLab() {
  const [checked, setChecked] = createSignal(false);
  const [action, setAction] = createSignal('None');
  const [dialogContainer, setDialogContainer] = createSignal<HTMLDivElement | null>(null);
  return (
    <div class="space-y-6">
      <label class={switchStyles.Label}>
        <Switch.Root class={switchStyles.Switch} checked={checked()} onCheckedChange={setChecked}>
          <Switch.Thumb class={switchStyles.Thumb} />
        </Switch.Root>
        Controlled notifications
      </label>
      <p role="status">Notifications {checked() ? 'on' : 'off'}</p>
      <Button class={buttonStyles.Button} onClick={() => setChecked(!checked())}>
        Toggle externally
      </Button>
      <Button class={buttonStyles.Button} disabled>
        Disabled action
      </Button>
      <Dialog.Root>
        <Dialog.Trigger class={dialogStyles.Button}>Open nested example</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop class={dialogStyles.Backdrop} />
          <Dialog.Popup ref={setDialogContainer} class={dialogStyles.Popup}>
            <Dialog.Title class={dialogStyles.Title}>Nested menu</Dialog.Title>
            <Dialog.Description>
              Open the menu, select an action, then close the dialog to check focus restoration.
            </Dialog.Description>
            <Menu.Root>
              <Menu.Trigger class={menuStyles.Button}>Actions</Menu.Trigger>
              <Menu.Portal container={dialogContainer()}>
                <Menu.Positioner sideOffset={8}>
                  <Menu.Popup class={menuStyles.Popup}>
                    <Menu.Item class={menuStyles.Item} onClick={() => setAction('Saved')}>
                      Save
                    </Menu.Item>
                    <Menu.Item class={menuStyles.Item} disabled>
                      Unavailable
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <p role="status">Action: {action()}</p>
            <Dialog.Close class={dialogStyles.Button}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
