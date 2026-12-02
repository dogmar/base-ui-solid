import { detachedTriggersConformanceTests, createRenderer } from '#test-utils';
import { Tooltip } from '..';

detachedTriggersConformanceTests({
  render: createRenderer().render,
  createHandle: Tooltip.createHandle,
  Root: Tooltip.Root,
  Trigger: Tooltip.Trigger,
  Portal: Tooltip.Portal,
  Positioner: Tooltip.Positioner,
  Popup: Tooltip.Popup,
  Viewport: Tooltip.Viewport,
  // Keeps the real browser pointer from hovering the triggers; the suite dispatches the events.
  triggerProps: { delay: 0, style: { 'pointer-events': 'none' } },
  openInteractions: ['hover', 'focus'],
  ariaExpanded: false,
  throwOnMissingTrigger: true,
});
