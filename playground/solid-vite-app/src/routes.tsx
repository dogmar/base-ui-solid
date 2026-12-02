import type { Component } from 'solid-js';
import Accordion from './demos/accordion';
import AlertDialog from './demos/alert-dialog';
import Autocomplete from './demos/autocomplete';
import Avatar from './demos/avatar';
import Button from './demos/button';
import Checkbox from './demos/checkbox';
import CheckboxGroup from './demos/checkbox-group';
import Collapsible from './demos/collapsible';
import Combobox from './demos/combobox';
import ContextMenu from './demos/context-menu';
import Dialog from './demos/dialog';
import Drawer from './demos/drawer';
import Field from './demos/field';
import Fieldset from './demos/fieldset';
import Form from './demos/form';
import Input from './demos/input';
import Menu from './demos/menu';
import Menubar from './demos/menubar';
import Meter from './demos/meter';
import NavigationMenu from './demos/navigation-menu';
import NumberField from './demos/number-field';
import OtpField from './demos/otp-field';
import Popover from './demos/popover';
import PreviewCard from './demos/preview-card';
import Progress from './demos/progress';
import RadioGroup from './demos/radio-group';
import ScrollArea from './demos/scroll-area';
import Select from './demos/select';
import Separator from './demos/separator';
import Slider from './demos/slider';
import Switch from './demos/switch';
import Tabs from './demos/tabs';
import Toast from './demos/toast';
import Toggle from './demos/toggle';
import ToggleGroup from './demos/toggle-group';
import Toolbar from './demos/toolbar';
import Tooltip from './demos/tooltip';
import ContainedTriggers from './experiments/perf/contained-triggers';
import DetachedTriggers from './experiments/perf/detached-triggers';
import { Utilities, InteractionLab } from './demos/utilities';

export const routes: { path: string; label: string; component: Component }[] = [
  { path: '/components/accordion', label: 'Accordion', component: Accordion },
  { path: '/components/alert-dialog', label: 'Alert dialog', component: AlertDialog },
  { path: '/components/autocomplete', label: 'Autocomplete', component: Autocomplete },
  { path: '/components/avatar', label: 'Avatar', component: Avatar },
  { path: '/components/button', label: 'Button', component: Button },
  { path: '/components/checkbox', label: 'Checkbox', component: Checkbox },
  { path: '/components/checkbox-group', label: 'Checkbox group', component: CheckboxGroup },
  { path: '/components/collapsible', label: 'Collapsible', component: Collapsible },
  { path: '/components/combobox', label: 'Combobox', component: Combobox },
  { path: '/components/context-menu', label: 'Context menu', component: ContextMenu },
  { path: '/components/dialog', label: 'Dialog', component: Dialog },
  { path: '/components/drawer', label: 'Drawer', component: Drawer },
  { path: '/components/field', label: 'Field', component: Field },
  { path: '/components/fieldset', label: 'Fieldset', component: Fieldset },
  { path: '/components/form', label: 'Form', component: Form },
  { path: '/components/input', label: 'Input', component: Input },
  { path: '/components/menu', label: 'Menu', component: Menu },
  { path: '/components/menubar', label: 'Menubar', component: Menubar },
  { path: '/components/meter', label: 'Meter', component: Meter },
  { path: '/components/navigation-menu', label: 'Navigation menu', component: NavigationMenu },
  { path: '/components/number-field', label: 'Number field', component: NumberField },
  { path: '/components/otp-field', label: 'OTP field', component: OtpField },
  { path: '/components/popover', label: 'Popover', component: Popover },
  { path: '/components/preview-card', label: 'Preview card', component: PreviewCard },
  { path: '/components/progress', label: 'Progress', component: Progress },
  { path: '/components/radio-group', label: 'Radio group', component: RadioGroup },
  { path: '/components/scroll-area', label: 'Scroll area', component: ScrollArea },
  { path: '/components/select', label: 'Select', component: Select },
  { path: '/components/separator', label: 'Separator', component: Separator },
  { path: '/components/slider', label: 'Slider', component: Slider },
  { path: '/components/switch', label: 'Switch', component: Switch },
  { path: '/components/tabs', label: 'Tabs', component: Tabs },
  { path: '/components/toast', label: 'Toast', component: Toast },
  { path: '/components/toggle', label: 'Toggle', component: Toggle },
  { path: '/components/toggle-group', label: 'Toggle group', component: ToggleGroup },
  { path: '/components/toolbar', label: 'Toolbar', component: Toolbar },
  { path: '/components/tooltip', label: 'Tooltip', component: Tooltip },
  { path: '/components/radio', label: 'Radio', component: RadioGroup },
  { path: '/utils/direction-provider', label: 'direction-provider', component: Utilities },
  { path: '/utils/csp-provider', label: 'csp-provider', component: Utilities },
  { path: '/utils/merge-props', label: 'merge-props', component: Utilities },
  { path: '/utils/use-render', label: 'use-render', component: Utilities },
  {
    path: '/interactions',
    label: 'Controlled, disabled, and nested interactions',
    component: InteractionLab,
  },
  {
    path: '/perf/contained-triggers',
    label: 'Base UI contained triggers',
    component: ContainedTriggers,
  },
  {
    path: '/perf/detached-triggers',
    label: 'Base UI detached triggers',
    component: DetachedTriggers,
  },
];
