import { describeConformance, viewportConformanceTests, createRenderer } from '#test-utils';
import { Show } from 'solid-js';
import { Menu } from '..';

viewportConformanceTests({
  render: createRenderer().render,
  openOn: 'click',
  createComponent: (props) => (
    <Menu.Root {...props.root}>
      {(state) => (
        <>
          {props.triggers.map((trigger, index) => (
            <Show when={trigger.key ?? String(index)} keyed>
              {(_key) => <Menu.Trigger {...trigger} />}
            </Show>
          ))}
          <Menu.Portal {...props.portal}>
            <Menu.Positioner {...props.positioner}>
              <Menu.Popup {...props.popup}>
                <Menu.Viewport {...props.viewport}>
                  {props.renderContent(state.payload)}
                </Menu.Viewport>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </>
      )}
    </Menu.Root>
  ),
});

const { render } = createRenderer();
describeConformance(
  (props) => <Menu.Viewport {...props} />,
  () => ({
    refInstanceof: window.HTMLDivElement,
    render(node) {
      return render(() => (
        <Menu.Root open>
          <Menu.Trigger>Trigger</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>{node()}</Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
    },
  }),
);
