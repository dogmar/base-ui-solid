import { omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../internals/types';
import { useTransitionStatus } from '../internals/useTransitionStatus';
import type { TransitionStatus } from '../internals/useTransitionStatus';
import { useOpenChangeComplete } from '../internals/useOpenChangeComplete';
import { useRenderElement } from '../internals/useRenderElement';
import { transitionStatusMapping } from '../internals/stateAttributesMapping';
import { createRef } from '../solid-utils/refs';

// The public wrappers mount this component only when selected or kept mounted, avoiding the
// setup costs for unselected items. Pass selection as a prop so the indicator observes changes.
export function ItemIndicator(componentProps: ItemIndicatorProps): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'keepMounted',
    'selected',
    'ref',
  );

  const selected = () => componentProps.selected;

  const indicatorRef = createRef<HTMLSpanElement>();

  const { transitionStatus, setMounted } = useTransitionStatus(selected);

  const state: ItemIndicatorState = {
    get selected() {
      return selected();
    },
    get transitionStatus() {
      return transitionStatus();
    },
  };

  const element = useRenderElement('span', componentProps, {
    ref: [indicatorRef],
    state,
    props: [
      {
        'aria-hidden': 'true',
        children: '✔️',
      },
      elementProps,
    ],
    stateAttributesMapping: transitionStatusMapping,
  });

  useOpenChangeComplete({
    batch: true,
    get enabled() {
      return !selected();
    },
    get open() {
      return selected();
    },
    ref: indicatorRef,
    onComplete() {
      if (!untrack(selected)) {
        setMounted(false);
      }
    },
  });

  return element;
}

interface ItemIndicatorState {
  selected: boolean;
  transitionStatus: TransitionStatus;
}

interface ItemIndicatorProps extends BaseUIComponentProps<'span', ItemIndicatorState> {
  keepMounted?: boolean | undefined;
  selected: boolean;
}
