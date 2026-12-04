import { Meter } from '@base-ui/solid/meter';
import { Progress } from '@base-ui/solid/progress';
import { Fieldset } from '@base-ui/solid/fieldset';
import { Loading, For, createRenderEffect, createSignal } from 'solid-js';
import { Collapsible } from '@base-ui/solid/collapsible';
import { Accordion } from '@base-ui/solid/accordion';
import { NavigationMenu } from '@base-ui/solid/navigation-menu';
import { Avatar } from '@base-ui/solid/avatar';
import { Select } from '@base-ui/solid/select';
import { CheckboxGroup } from '@base-ui/solid/checkbox-group';
import { Checkbox } from '@base-ui/solid/checkbox';
import { OTPField } from '@base-ui/solid/otp-field';
import { Form } from '@base-ui/solid/form';
import { Field } from '@base-ui/solid/field';
import { Input } from '@base-ui/solid/input';
import { Menu } from '@base-ui/solid/menu';
import { Slider } from '@base-ui/solid/slider';
import { Tooltip } from '@base-ui/solid/tooltip';
import { Dialog } from '@base-ui/solid/dialog';
import { Autocomplete } from '@base-ui/solid/autocomplete';
import { Combobox } from '@base-ui/solid/combobox';
import { useCompositeListItem } from '../../src/internals/composite/list/useCompositeListItem';
import { CompositeList } from '../../src/internals/composite/list/CompositeList';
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

export function FilteredMenuItems() {
  return (
    <Menu.FilterProvider defaultValue="del">
      <Menu.Root open>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Filter actions" />
              <Menu.List>
                <Menu.Item>Rename</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.List>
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

export function OtpSlots(props: {
  id?: string;
  name?: string;
  required?: boolean;
  validationType?: 'alphanumeric';
}) {
  return (
    <OTPField.Root length={6} data-testid="root" {...props}>
      {Array.from({ length: 6 }, () => (
        <OTPField.Input />
      ))}
    </OTPField.Root>
  );
}

function FixtureCheckbox(props: {
  id?: string | undefined;
  nativeButton: boolean;
  parent?: boolean;
  value?: string;
  'data-testid'?: string;
}) {
  return props.nativeButton ? (
    <Checkbox.Root {...props} render="button" />
  ) : (
    <Checkbox.Root {...props} />
  );
}

export function CheckboxFieldId(props: {
  nativeButton: boolean;
  checkboxKey?: string;
  checkboxId?: string | undefined;
}) {
  return (
    <Field.Root>
      <Field.Label data-testid="label">Label</Field.Label>
      <For each={[props.checkboxKey]}>
        {() => <FixtureCheckbox id={props.checkboxId} nativeButton={props.nativeButton} />}
      </For>
    </Field.Root>
  );
}

export function CheckboxSharedField(props: { nativeButton: boolean }) {
  return (
    <Field.Root name="apples">
      <Field.Label>Apples</Field.Label>
      <CheckboxGroup allValues={['fuji', 'gala']}>
        <FixtureCheckbox parent data-testid="parent" nativeButton={props.nativeButton} />
        <FixtureCheckbox value="fuji" data-testid="fuji" nativeButton={props.nativeButton} />
        <FixtureCheckbox value="gala" data-testid="gala" nativeButton={props.nativeButton} />
      </CheckboxGroup>
    </Field.Root>
  );
}

export function CheckboxFieldItem(props: { nativeButton: boolean; parent: boolean }) {
  return (
    <Field.Root name="apple">
      <CheckboxGroup allValues={['fuji']}>
        <Field.Item>
          <Field.Label data-testid="label">Fuji</Field.Label>
          <FixtureCheckbox
            parent={props.parent}
            value={props.parent ? undefined : 'fuji'}
            nativeButton={props.nativeButton}
          />
        </Field.Item>
      </CheckboxGroup>
    </Field.Root>
  );
}

export function CheckboxFieldGroup(props: { nativeButton: boolean }) {
  return (
    <Field.Root name="apple">
      <CheckboxGroup allValues={['fuji']}>
        <Field.Item>
          <Field.Label data-testid="label">All</Field.Label>
          <FixtureCheckbox parent data-testid="parent" nativeButton={props.nativeButton} />
        </Field.Item>
        <Field.Item>
          <Field.Label data-testid="label">Fuji</Field.Label>
          <FixtureCheckbox value="fuji" data-testid="fuji" nativeButton={props.nativeButton} />
        </Field.Item>
      </CheckboxGroup>
    </Field.Root>
  );
}

export function SelectAriaInput() {
  return (
    <Select.Root>
      <Select.Label data-testid="label">Font</Select.Label>
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
    </Select.Root>
  );
}

export function ComboboxAriaInput() {
  return (
    <Combobox.Root>
      <Combobox.Input data-testid="input" />
      <Combobox.Portal>
        <Combobox.Positioner />
      </Combobox.Portal>
    </Combobox.Root>
  );
}

export function ComboboxAriaTrigger() {
  return (
    <Combobox.Root>
      <Combobox.Trigger data-testid="trigger" />
      <Combobox.Portal>
        <Combobox.Positioner />
      </Combobox.Portal>
    </Combobox.Root>
  );
}

export function ComboboxLabel() {
  return (
    <Combobox.Root inline>
      <Combobox.Label data-testid="label">Food</Combobox.Label>
      <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
      <Combobox.Input data-testid="input" />
    </Combobox.Root>
  );
}

export function CompositeListItems(props: {
  elementsRef?: { current: Array<HTMLElement | null> };
}) {
  function Item(item: { label: string }) {
    const { ref, index } = useCompositeListItem();
    return <div ref={ref} data-testid={item.label} data-index={index()} />;
  }
  return (
    <CompositeList elementsRef={props.elementsRef ?? { current: [] }}>
      <Item label="a" />
      <Item label="b" />
    </CompositeList>
  );
}

export function FieldMissingLabel() {
  return (
    <Field.Root>
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
      </Select.Root>
    </Field.Root>
  );
}

export function FieldSwapControl() {
  const [showSelect, setShowSelect] = createSignal(false, { ownedWrite: true });

  return (
    <>
      <Field.Root>
        <Field.Label nativeLabel={false} render="div" data-testid="label">
          Label
        </Field.Label>
        {showSelect() ? (
          <Select.Root>
            <Select.Trigger data-testid="trigger">
              <Select.Value placeholder="Pick one" />
            </Select.Trigger>
          </Select.Root>
        ) : (
          <Checkbox.Root data-testid="checkbox" />
        )}
      </Field.Root>
      <button type="button" onClick={() => setShowSelect((prev) => !prev)}>
        Toggle
      </button>
    </>
  );
}

export function FieldRemoveLabel() {
  const [showLabel, setShowLabel] = createSignal(true, { ownedWrite: true });

  return (
    <>
      <Field.Root>
        {showLabel() ? (
          <Field.Label nativeLabel={false} render="div" data-testid="label">
            Label
          </Field.Label>
        ) : null}
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value placeholder="Pick one" />
          </Select.Trigger>
        </Select.Root>
      </Field.Root>
      <button type="button" onClick={() => setShowLabel(false)}>
        Remove Label
      </button>
    </>
  );
}

export function FocusedFieldControl() {
  return (
    <Field.Root data-testid="root">
      <Field.Label data-testid="label">Name</Field.Label>
      <Field.Control autofocus />
    </Field.Root>
  );
}

export const TRANSPARENT_IMAGE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export function CachedAvatar(props: { keepMounted?: boolean }) {
  return (
    <Avatar.Root>
      <Avatar.Image
        data-testid="image"
        keepMounted={props.keepMounted}
        src={TRANSPARENT_IMAGE_DATA_URI}
        alt="Jane Doe"
      />
      <Avatar.Fallback>JD</Avatar.Fallback>
    </Avatar.Root>
  );
}

export function NavigationMenuServerContent(props: { keepMounted: boolean }) {
  return (
    <NavigationMenu.Root>
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
          <NavigationMenu.Content keepMounted={props.keepMounted} data-testid="content-1">
            <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner>
          <NavigationMenu.Popup>
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}

export function AccordionAssociations() {
  return (
    <Accordion.Root defaultValue={[0]}>
      <Accordion.Item value={0}>
        <Accordion.Header>
          <Accordion.Trigger>Trigger 1</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>Panel contents 1</Accordion.Panel>
      </Accordion.Item>
    </Accordion.Root>
  );
}

export function AnimatedOpenAccordion() {
  return (
    <>
      <style>{`
            @keyframes panel-slide-down {
              from {
                height: 0;
              }

              to {
                height: var(--accordion-panel-height);
              }
            }
          `}</style>

      <Accordion.Root defaultValue={[0]}>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel
            data-testid="panel"
            style={{
              'animation-duration': '100ms',
              'animation-name': 'panel-slide-down',
              'animation-timing-function': 'linear',
            }}
          >
            This is panel content
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    </>
  );
}

export function AnimatedOpenCollapsible() {
  return (
    <>
      <style>{`
            @keyframes panel-slide-down {
              from {
                height: 0;
              }

              to {
                height: var(--collapsible-panel-height);
              }
            }

            .animation-test-panel[data-open] {
              animation: panel-slide-down 100ms linear;
            }
          `}</style>

      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
        <Collapsible.Panel className="animation-test-panel" data-testid="panel">
          Panel content
        </Collapsible.Panel>
      </Collapsible.Root>
    </>
  );
}

export function InlineAnimatedOpenCollapsible() {
  return (
    <>
      <style>{`
            @keyframes panel-slide-down {
              from {
                height: 0;
              }

              to {
                height: var(--collapsible-panel-height);
              }
            }
          `}</style>

      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
        <Collapsible.Panel
          data-testid="panel"
          style={{
            'animation-duration': '100ms',
            'animation-name': 'panel-slide-down',
            'animation-timing-function': 'linear',
          }}
        >
          Panel content
        </Collapsible.Panel>
      </Collapsible.Root>
    </>
  );
}

export function HydratedFieldset(props: { legend: boolean }) {
  return (
    <Fieldset.Root data-testid="fieldset">
      {props.legend && <Fieldset.Legend data-testid="legend">Legend</Fieldset.Legend>}
    </Fieldset.Root>
  );
}

export function HydratedMeter(props: { suspense: boolean }) {
  return (
    <Meter.Root value={1234.5} max={2000} format={{ maximumFractionDigits: 1 }}>
      {props.suspense ? (
        <Loading fallback={null}>
          <Meter.Value data-testid="value" />
        </Loading>
      ) : (
        <Meter.Value data-testid="value" />
      )}
    </Meter.Root>
  );
}

export function HydratedProgress(props: { suspense: boolean }) {
  return (
    <Progress.Root value={1234.5} max={2000} format={{ maximumFractionDigits: 1 }}>
      {props.suspense ? (
        <Loading fallback={null}>
          <Progress.Value data-testid="value" />
        </Loading>
      ) : (
        <Progress.Value data-testid="value" />
      )}
    </Progress.Root>
  );
}

export function HydratedSlider(props: { suspense: boolean }) {
  return (
    <Slider.Root defaultValue={1000} max={2000} format={{ maximumFractionDigits: 1 }}>
      {props.suspense ? (
        <Loading fallback={null}>
          <Slider.Value data-testid="value" />
        </Loading>
      ) : (
        <Slider.Value data-testid="value" />
      )}
      <Slider.Control>
        <Slider.Thumb />
      </Slider.Control>
    </Slider.Root>
  );
}

export function HydrationSlider(props: { range: boolean; alignment: 'edge' | 'center' }) {
  return (
    <Slider.Root
      defaultValue={props.range ? [30, 40] : 30}
      thumbAlignment={props.alignment}
      style={{ width: '100px' }}
    >
      <Slider.Value />
      <Slider.Control>
        <Slider.Track>
          <Slider.Indicator />
          <Slider.Thumb index={0} data-testid="thumb" />
          {props.range && <Slider.Thumb index={1} data-testid="thumb" />}
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}
