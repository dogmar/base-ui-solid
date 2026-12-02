import { Dialog } from '@base-ui/solid/dialog';
import { Autocomplete } from '@base-ui/solid/autocomplete';
import { Combobox } from '@base-ui/solid/combobox';
import { useButton } from '../../src/internals/use-button/useButton';

export function FormOwnership() {
  return (
    <Autocomplete.Root items={['alpha', 'beta']} name="search">
      <Autocomplete.Input data-testid="input" />
      <Autocomplete.Portal>
        <Autocomplete.Positioner />
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}

export function ExternalCollection() {
  const items = Combobox.createItems([] as { id: string; name: string }[], {
    getValue: (person) => person.id,
    getLabel: (person) => person.name,
  });
  return (
    <Combobox.Root
      items={items}
      filteredItems={[{ id: 'user-1', name: 'Alice' }]}
      defaultValue="user-1"
    >
      <Combobox.Input data-testid="input" />
    </Combobox.Root>
  );
}

export function NonNativeButton() {
  const { getButtonProps } = useButton({ disabled: true, native: false });
  return <span {...getButtonProps()} />;
}

export function NativeButton() {
  const { getButtonProps } = useButton({ disabled: true });
  return (
    <button type="submit" {...getButtonProps()}>
      Submit
    </button>
  );
}

export function DetachedDialogTrigger() {
  const handle = Dialog.createHandle();
  return (
    <>
      <Dialog.Root handle={handle} defaultOpen defaultTriggerId="trigger" />
      <Dialog.Trigger handle={handle} id="trigger">
        Trigger
      </Dialog.Trigger>
    </>
  );
}
