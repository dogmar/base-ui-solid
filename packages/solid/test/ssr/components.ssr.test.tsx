import { describe, expect } from 'vitest';
import type { JSX } from '@solidjs/web';
import {
  Accordion,
  AlertDialog,
  Autocomplete,
  Avatar,
  Button,
  Checkbox,
  CheckboxGroup,
  Collapsible,
  Combobox,
  ContextMenu,
  CSPProvider,
  Dialog,
  DirectionProvider,
  Drawer,
  Field,
  Fieldset,
  Form,
  Input,
  Menu,
  Menubar,
  Meter,
  NavigationMenu,
  NumberField,
  OTPField,
  Popover,
  PreviewCard,
  Progress,
  Radio,
  RadioGroup,
  ScrollArea,
  Select,
  Separator,
  Slider,
  Switch,
  Tabs,
  Toast,
  Toggle,
  ToggleGroup,
  Toolbar,
  Tooltip,
} from '@base-ui/solid';
import { renderCollectingDiagnostics } from './renderCollectingDiagnostics';

/**
 * Server-render smoke tests: every component family renders on the server build (no `document`,
 * no `window`) with its popups closed. Content placed inside a portal carries `POPUP`, which must
 * not reach the server output because a closed portal renders nothing.
 *
 * Rendering must also stay free of Solid's server diagnostics, with one known exception:
 * `[SERVER_WRITE]` (a signal or store written during server render). 21 families still write
 * during server render, through render effects ported from `useIsoLayoutEffect`, ref callbacks,
 * popup store syncing and label registration. Solid deprecates these writes and will make them an
 * error; fixing them is a port-wide change tracked separately. Once it lands, drop
 * `isKnownServerWrite` so the whole run must be write-free. Solid reports each category once per
 * process, so a per-family check is not possible.
 */

const POPUP = 'POPUP_CONTENT';
const items = ['apple', 'banana'];

const cases: Array<[name: string, render: () => JSX.Element]> = [
  [
    'Accordion',
    () => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ),
  ],
  [
    'AlertDialog',
    () => (
      <AlertDialog.Root>
        <AlertDialog.Trigger>Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop />
          <AlertDialog.Viewport>
            <AlertDialog.Popup>
              <AlertDialog.Title>{POPUP}</AlertDialog.Title>
              <AlertDialog.Description>{POPUP}</AlertDialog.Description>
              <AlertDialog.Close>Close</AlertDialog.Close>
            </AlertDialog.Popup>
          </AlertDialog.Viewport>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ),
  ],
  [
    'Autocomplete',
    () => (
      <Autocomplete.Root items={items}>
        <Autocomplete.Input />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                {(item: string) => <Autocomplete.Item value={item}>{POPUP}</Autocomplete.Item>}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ),
  ],
  [
    'Avatar',
    () => (
      <Avatar.Root>
        <Avatar.Image src="/avatar.png" alt="" />
        <Avatar.Fallback>AB</Avatar.Fallback>
      </Avatar.Root>
    ),
  ],
  ['Button', () => <Button>Button</Button>],
  [
    'Checkbox',
    () => (
      <Checkbox.Root>
        <Checkbox.Indicator />
      </Checkbox.Root>
    ),
  ],
  [
    'CheckboxGroup',
    () => (
      <CheckboxGroup defaultValue={['a']}>
        <Checkbox.Root value="a" />
        <Checkbox.Root value="b" />
      </CheckboxGroup>
    ),
  ],
  [
    'Collapsible',
    () => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel>Panel</Collapsible.Panel>
      </Collapsible.Root>
    ),
  ],
  [
    'Combobox',
    () => (
      <Combobox.Root items={items}>
        <Combobox.Input />
        <Combobox.Trigger />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{POPUP}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
  ],
  [
    'ContextMenu',
    () => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Target</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>{POPUP}</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ),
  ],
  [
    'CSPProvider',
    () => (
      <CSPProvider nonce="abc">
        <Button>Button</Button>
      </CSPProvider>
    ),
  ],
  [
    'Dialog',
    () => (
      <Dialog.Root>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Viewport>
            <Dialog.Popup>
              <Dialog.Title>{POPUP}</Dialog.Title>
              <Dialog.Close>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  ],
  [
    'DirectionProvider',
    () => (
      <DirectionProvider direction="rtl">
        <Button>Button</Button>
      </DirectionProvider>
    ),
  ],
  [
    'Drawer',
    () => (
      <Drawer.Root>
        <Drawer.Trigger>Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop />
          <Drawer.Viewport>
            <Drawer.Popup>
              <Drawer.Title>{POPUP}</Drawer.Title>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ),
  ],
  [
    'Field, Fieldset and Form',
    () => (
      <Form>
        <Fieldset.Root>
          <Fieldset.Legend>Legend</Fieldset.Legend>
          <Field.Root name="email">
            <Field.Label>Email</Field.Label>
            <Field.Control />
            <Field.Description>Description</Field.Description>
            <Field.Error />
          </Field.Root>
        </Fieldset.Root>
      </Form>
    ),
  ],
  ['Input', () => <Input />],
  [
    'Menu',
    () => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>{POPUP}</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ),
  ],
  [
    'Menu (filterable)',
    () => (
      <Menu.FilterProvider>
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter" />
                <Menu.List>
                  <Menu.Item>{POPUP}</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ),
  ],
  [
    'Menubar',
    () => (
      <Menubar>
        <Menu.Root>
          <Menu.Trigger>File</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>{POPUP}</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
    ),
  ],
  [
    'Meter',
    () => (
      <Meter.Root value={40}>
        <Meter.Label>Label</Meter.Label>
        <Meter.Value />
        <Meter.Track>
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>
    ),
  ],
  [
    'NavigationMenu',
    () => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>{POPUP}</NavigationMenu.Content>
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
    ),
  ],
  [
    'NumberField',
    () => (
      <NumberField.Root defaultValue={1}>
        <NumberField.Group>
          <NumberField.Decrement />
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Group>
      </NumberField.Root>
    ),
  ],
  [
    'OTPField',
    () => (
      <OTPField.Root length={4}>
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
      </OTPField.Root>
    ),
  ],
  [
    'Popover',
    () => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Title>{POPUP}</Popover.Title>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ),
  ],
  [
    'PreviewCard',
    () => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="/">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner>
            <PreviewCard.Popup>{POPUP}</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ),
  ],
  [
    'Progress',
    () => (
      <Progress.Root value={40}>
        <Progress.Label>Label</Progress.Label>
        <Progress.Value />
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
    ),
  ],
  [
    'Radio and RadioGroup',
    () => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a">
          <Radio.Indicator />
        </Radio.Root>
        <Radio.Root value="b">
          <Radio.Indicator />
        </Radio.Root>
      </RadioGroup>
    ),
  ],
  [
    'ScrollArea',
    () => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar>
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
        <ScrollArea.Corner />
      </ScrollArea.Root>
    ),
  ],
  [
    'Select',
    () => (
      <Select.Root>
        <Select.Trigger>
          <Select.Value />
          <Select.Icon />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List>
                <Select.Item value="apple">
                  <Select.ItemText>{POPUP}</Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
  ],
  [
    'Select (filterable)',
    () => (
      <Select.FilterProvider>
        <Select.Root>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Input aria-label="Filter" />
                <Select.List>
                  <Select.Item value="apple">
                    <Select.ItemText>{POPUP}</Select.ItemText>
                  </Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Select.FilterProvider>
    ),
  ],
  ['Separator', () => <Separator />],
  [
    'Slider',
    () => (
      <Slider.Root defaultValue={30}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ),
  ],
  [
    'Switch',
    () => (
      <Switch.Root>
        <Switch.Thumb />
      </Switch.Root>
    ),
  ],
  [
    'Tabs',
    () => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
          <Tabs.Indicator />
        </Tabs.List>
        <Tabs.Panel value="a">Panel A</Tabs.Panel>
        <Tabs.Panel value="b">Panel B</Tabs.Panel>
      </Tabs.Root>
    ),
  ],
  [
    'Toast',
    () => (
      <Toast.Provider>
        <Toast.Portal>
          <Toast.Viewport />
        </Toast.Portal>
      </Toast.Provider>
    ),
  ],
  ['Toggle', () => <Toggle>Toggle</Toggle>],
  [
    'ToggleGroup',
    () => (
      <ToggleGroup>
        <Toggle value="a">A</Toggle>
        <Toggle value="b">B</Toggle>
      </ToggleGroup>
    ),
  ],
  [
    'Toolbar',
    () => (
      <Toolbar.Root>
        <Toolbar.Button>Button</Toolbar.Button>
        <Toolbar.Separator />
        <Toolbar.Link href="/">Link</Toolbar.Link>
        <Toolbar.Input />
      </Toolbar.Root>
    ),
  ],
  [
    'Tooltip',
    () => (
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Hover</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>{POPUP}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>
    ),
  ],
];

function isKnownServerWrite(diagnostic: string) {
  return diagnostic.includes('[SERVER_WRITE]');
}

describe('server rendering', () => {
  it.each(cases)('%s renders on the server with popups closed', (_name, render) => {
    const { html, diagnostics } = renderCollectingDiagnostics(render);
    expect(html).not.toContain(POPUP);
    expect(diagnostics.filter((diagnostic) => !isKnownServerWrite(diagnostic))).toEqual([]);
  });
});
