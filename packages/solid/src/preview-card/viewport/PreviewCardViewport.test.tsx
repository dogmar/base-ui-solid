import { describeConformance, viewportConformanceTests, createRenderer } from '#test-utils';
import { Show } from 'solid-js';
import { PreviewCard } from '..';

viewportConformanceTests({
  render: createRenderer().render,
  openOn: 'focus',
  createComponent: (props) => (
    <PreviewCard.Root {...props.root}>
      {(state) => (
        <>
          {props.triggers.map((trigger, index) => (
            <Show when={trigger.key ?? String(index)} keyed>
              {(_key) => <PreviewCard.Trigger href="#" {...trigger} delay={0} />}
            </Show>
          ))}
          <PreviewCard.Portal {...props.portal}>
            <PreviewCard.Positioner {...props.positioner}>
              <PreviewCard.Popup {...props.popup}>
                <PreviewCard.Viewport {...props.viewport}>
                  {props.renderContent(state.payload)}
                </PreviewCard.Viewport>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </>
      )}
    </PreviewCard.Root>
  ),
});

const { render } = createRenderer();
describeConformance(
  (props) => <PreviewCard.Viewport {...props} />,
  () => ({
    refInstanceof: window.HTMLDivElement,
    render(node) {
      return render(() => (
        <PreviewCard.Root open>
          <PreviewCard.Trigger>Trigger</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>{node()}</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ));
    },
  }),
);
