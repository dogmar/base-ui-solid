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
import FilterList from './experiments/perf/filter-list';
import { Utilities, InteractionLab } from './demos/utilities';

export type RouteEntry =
  | { type: 'route'; path: string; label: string; component: Component; showInNav?: boolean }
  | { type: 'redirect'; path: string; to: string }
  | { type: 'header'; label: string };

const defaultRoute = '/perf/contained-triggers';

export const routes: RouteEntry[] = [
  { type: 'header', label: 'Components' },
  {
    type: 'route',
    showInNav: true,
    path: '/components/accordion',
    label: 'Accordion',
    component: Accordion,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/alert-dialog',
    label: 'Alert dialog',
    component: AlertDialog,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/autocomplete',
    label: 'Autocomplete',
    component: Autocomplete,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/avatar',
    label: 'Avatar',
    component: Avatar,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/button',
    label: 'Button',
    component: Button,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/checkbox',
    label: 'Checkbox',
    component: Checkbox,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/checkbox-group',
    label: 'Checkbox group',
    component: CheckboxGroup,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/collapsible',
    label: 'Collapsible',
    component: Collapsible,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/combobox',
    label: 'Combobox',
    component: Combobox,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/context-menu',
    label: 'Context menu',
    component: ContextMenu,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/dialog',
    label: 'Dialog',
    component: Dialog,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/drawer',
    label: 'Drawer',
    component: Drawer,
  },
  { type: 'route', showInNav: true, path: '/components/field', label: 'Field', component: Field },
  {
    type: 'route',
    showInNav: true,
    path: '/components/fieldset',
    label: 'Fieldset',
    component: Fieldset,
  },
  { type: 'route', showInNav: true, path: '/components/form', label: 'Form', component: Form },
  { type: 'route', showInNav: true, path: '/components/input', label: 'Input', component: Input },
  { type: 'route', showInNav: true, path: '/components/menu', label: 'Menu', component: Menu },
  {
    type: 'route',
    showInNav: true,
    path: '/components/menubar',
    label: 'Menubar',
    component: Menubar,
  },
  { type: 'route', showInNav: true, path: '/components/meter', label: 'Meter', component: Meter },
  {
    type: 'route',
    showInNav: true,
    path: '/components/navigation-menu',
    label: 'Navigation menu',
    component: NavigationMenu,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/number-field',
    label: 'Number field',
    component: NumberField,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/otp-field',
    label: 'OTP field',
    component: OtpField,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/popover',
    label: 'Popover',
    component: Popover,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/preview-card',
    label: 'Preview card',
    component: PreviewCard,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/progress',
    label: 'Progress',
    component: Progress,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/radio-group',
    label: 'Radio group',
    component: RadioGroup,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/scroll-area',
    label: 'Scroll area',
    component: ScrollArea,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/select',
    label: 'Select',
    component: Select,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/separator',
    label: 'Separator',
    component: Separator,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/slider',
    label: 'Slider',
    component: Slider,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/switch',
    label: 'Switch',
    component: Switch,
  },
  { type: 'route', showInNav: true, path: '/components/tabs', label: 'Tabs', component: Tabs },
  { type: 'route', showInNav: true, path: '/components/toast', label: 'Toast', component: Toast },
  {
    type: 'route',
    showInNav: true,
    path: '/components/toggle',
    label: 'Toggle',
    component: Toggle,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/toggle-group',
    label: 'Toggle group',
    component: ToggleGroup,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/toolbar',
    label: 'Toolbar',
    component: Toolbar,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/tooltip',
    label: 'Tooltip',
    component: Tooltip,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/components/radio',
    label: 'Radio',
    component: RadioGroup,
  },
  { type: 'header', label: 'Utilities' },
  {
    type: 'route',
    showInNav: true,
    path: '/utils/direction-provider',
    label: 'direction-provider',
    component: Utilities,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/utils/csp-provider',
    label: 'csp-provider',
    component: Utilities,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/utils/merge-props',
    label: 'merge-props',
    component: Utilities,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/utils/use-render',
    label: 'use-render',
    component: Utilities,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/interactions',
    label: 'Controlled, disabled, and nested interactions',
    component: InteractionLab,
  },
  { type: 'header', label: 'Performance benchmarks' },
  { type: 'redirect', path: '/perf', to: defaultRoute },
  {
    type: 'route',
    showInNav: true,
    path: '/perf/contained-triggers',
    label: 'Base UI contained triggers',
    component: ContainedTriggers,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/perf/detached-triggers',
    label: 'Base UI detached triggers',
    component: DetachedTriggers,
  },
  {
    type: 'route',
    showInNav: true,
    path: '/perf/filter-list',
    label: 'Base UI filtering long lists',
    component: FilterList,
  },
];
