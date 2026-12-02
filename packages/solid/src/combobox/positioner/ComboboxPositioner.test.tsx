import { createRenderer, positionerConformanceTests } from '#test-utils';
import { Combobox } from '../index';

positionerConformanceTests({
  render: createRenderer().render,
  stableState: false,
  createComponent: ({ root, trigger, positioner, popup }) => (
    <Combobox.Root {...root}>
      <Combobox.Input {...trigger} />
      <Combobox.Portal>
        <Combobox.Positioner {...positioner}>
          <Combobox.Popup {...popup}>Popup</Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  ),
});
