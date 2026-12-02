import { describeConformance, viewportConformanceTests, createRenderer } from '#test-utils';
import { Show } from 'solid-js';
import { Popover } from '..';

viewportConformanceTests({
  render: createRenderer().render,
  openOn: 'click',
  createComponent: (props) => (
    <Popover.Root {...props.root}>
      {(state) => (
        <>
          {props.triggers.map((trigger, index) => (
            <Show when={trigger.key ?? String(index)} keyed>
              {(_key) => <Popover.Trigger {...trigger} />}
            </Show>
          ))}
          <Popover.Portal {...props.portal}>
            <Popover.Positioner {...props.positioner}>
              <Popover.Popup {...props.popup}>
                <Popover.Viewport {...props.viewport}>
                  {props.renderContent(state.payload)}
                </Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </>
      )}
    </Popover.Root>
  ),
});

const { render } = createRenderer();
describeConformance(
  (props) => <Popover.Viewport {...props} />,
  () => ({
    refInstanceof: window.HTMLDivElement,
    render(node) {
      return render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>{node()}</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
    },
  }),
);
