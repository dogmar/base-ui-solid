import { expect, test, vi } from 'vitest';
import { flush } from 'solid-js';
import { render } from '@solidjs/testing-library';
import type { VirtualElement } from '@floating-ui/dom';
import { PopupTriggerMap } from '../popupTriggerMap';
import { FloatingRootStore } from '../floating-root/FloatingRootStore';
import type { UseFloatingReturn } from '../types';
import { useBaseUIFloating } from './useFloating';

function Test(props: {
  rootStore: FloatingRootStore;
  onRender: (value: UseFloatingReturn) => void;
}) {
  props.onRender(useBaseUIFloating({ rootStore: props.rootStore }));
  return null;
}

test('uses the supplied root store while preserving DOM and position references', () => {
  const referenceElement = document.createElement('button');
  const positionerElement = document.createElement('div');
  document.body.append(referenceElement, positionerElement);

  try {
    const store = new FloatingRootStore({
      open: true,
      anchorElement: referenceElement,
      positionerElement,
      triggerElements: new PopupTriggerMap(),
      defaultPopupId: undefined,
      onOpenChange: vi.fn(),
    });
    let floating: UseFloatingReturn | undefined;

    render(() => (
      <Test
        rootStore={store}
        onRender={(value) => {
          floating = value;
        }}
      />
    ));
    flush();

    expect(floating?.context.rootStore).toBe(store);
    expect(store.context.positioning).toBe(floating?.context);
    expect(floating?.refs.floating.current).toBe(positionerElement);
    expect(floating?.refs.domReference.current).toBe(referenceElement);

    const anchorOverride: VirtualElement = {
      getBoundingClientRect: () => new DOMRect(1, 2, 3, 4),
    };

    floating?.refs.setPositionReference(anchorOverride);
    flush();

    expect(floating?.refs.reference.current).toBe(anchorOverride);
    expect(floating?.elements.reference()).toBe(anchorOverride);
    expect(store.state.anchorElement).toBe(referenceElement);
    expect(floating?.refs.domReference.current).toBe(referenceElement);
  } finally {
    referenceElement.remove();
    positionerElement.remove();
  }
});
