import { Form } from '@base-ui/solid/form';
import { Field } from '@base-ui/solid/field';
import { Input } from '@base-ui/solid/input';
import { Menu } from '@base-ui/solid/menu';
import { Slider } from '@base-ui/solid/slider';
import { createRenderEffect, createSignal } from 'solid-js';
import { Tooltip } from '@base-ui/solid/tooltip';
import { Dialog } from '@base-ui/solid/dialog';
import { Autocomplete } from '@base-ui/solid/autocomplete';
import { Combobox } from '@base-ui/solid/combobox';
import { useFormatLocale } from '../../src/utils/useFormatLocale';
import { useIsHydrating } from '../../src/utils/useIsHydrating';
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

export function TooltipOwner(props: {
  handle?: ReturnType<typeof Tooltip.createHandle>;
  onOpenChange?: Tooltip.Root.Props['onOpenChange'];
}) {
  const fallbackHandle = Tooltip.createHandle();
  const handle = props.handle ?? fallbackHandle;
  const [open, setOpen] = createSignal(true);
  const [triggerId, setTriggerId] = createSignal('trigger-a');
  return (
    <>
      <button type="button" onClick={() => setTriggerId('trigger-b')}>
        Switch to B
      </button>
      <Tooltip.Root
        handle={handle}
        open={open()}
        triggerId={triggerId()}
        onOpenChange={(value, details) => {
          props.onOpenChange?.(value, details);
          setOpen(value);
        }}
      />
      {triggerId() === 'trigger-a' && (
        <Tooltip.Trigger handle={handle} id="trigger-a">
          Trigger A
        </Tooltip.Trigger>
      )}
    </>
  );
}

export function TooltipDeferredTrigger(props: {
  handle?: ReturnType<typeof Tooltip.createHandle>;
}) {
  const fallbackHandle = Tooltip.createHandle();
  const handle = props.handle ?? fallbackHandle;
  return (
    <Tooltip.Trigger handle={handle} id="trigger-b">
      Trigger B
    </Tooltip.Trigger>
  );
}

export function HydrationProbe() {
  const hydrating = useIsHydrating();
  return <span data-testid="value">{String(hydrating())}</span>;
}
export function LocaleProbe(props: {
  locale?: Intl.LocalesArgument;
  onObserve?: (locale: Intl.LocalesArgument | undefined) => void;
}) {
  const locale = useFormatLocale(() => props.locale);
  createRenderEffect(locale, (value) => {
    props.onObserve?.(value);
  });
  return <span data-testid="locale">{String(locale())}</span>;
}

export function SliderLabel() {
  return (
    <Slider.Root defaultValue={30} data-testid="root">
      <Slider.Label data-testid="label">Volume</Slider.Label>
      <Slider.Control>
        <Slider.Track>
          <Slider.Thumb />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}

export function EmptyFilterMenu() {
  return (
    <Menu.FilterProvider>
      <Menu.Root open>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Filter actions" />
              <Menu.Empty data-testid="empty">No actions found</Menu.Empty>
              <Menu.List />
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  );
}

export function AutocompleteForm1() {
  return (
    <Form>
      <Field.Root name="search">
        <Autocomplete.Root items={['alpha', 'alpine']} inline>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.List>
            {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
          </Autocomplete.List>
        </Autocomplete.Root>
      </Field.Root>
      <button type="submit">Submit</button>
    </Form>
  );
}

export function AutocompleteForm2() {
  return (
    <Form>
      <Field.Root name="search">
        <Autocomplete.Root items={['alpha', 'alpine']}>
          <Autocomplete.InputGroup>
            <Autocomplete.Input data-testid="input" />
            <Autocomplete.Trigger>Open</Autocomplete.Trigger>
          </Autocomplete.InputGroup>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </Field.Root>
      <button type="submit">Submit</button>
    </Form>
  );
}

export function AutocompleteForm3() {
  return (
    <Form>
      <Field.Root name="search">
        <Autocomplete.Root items={['alpha', 'alpine']} defaultValue="alpha">
          <Autocomplete.Trigger>
            <Autocomplete.Value />
          </Autocomplete.Trigger>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.Input
                  render={(props) => <Input {...(props as Input.Props)} />}
                  data-testid="input"
                />
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </Field.Root>
      <button type="submit">Submit</button>
    </Form>
  );
}
