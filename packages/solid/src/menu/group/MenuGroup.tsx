import { createSignal, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { MenuGroupContext } from './MenuGroupContext';
import { useMenuFilterImpl } from '../filter-root/MenuFilterContext';

/**
 * @internal
 */
export function MenuGroupPlain(componentProps: MenuGroup.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'ref');

  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true });

  const setLabelIdContext: MenuGroupContext = (updater) => {
    if (typeof updater === 'function') {
      setLabelId((currentId) => updater(currentId));
    } else {
      setLabelId(updater);
    }
  };

  return (
    <MenuGroupContext value={setLabelIdContext}>
      {useRenderElement('div', componentProps, {
        props: [
          {
            role: 'group',
            get 'aria-labelledby'() {
              return labelId();
            },
          },
          elementProps,
        ],
      })}
    </MenuGroupContext>
  );
}

/**
 * Groups related menu items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuGroup(props: MenuGroup.Props): JSX.Element {
  const Group = useMenuFilterImpl()?.Group ?? MenuGroupPlain;
  return <Group {...props} />;
}

export interface MenuGroupProps extends BaseUIComponentProps<'div', MenuGroupState> {
  /**
   * The content of the component.
   */
  children?: JSX.Element | undefined;
}

export interface MenuGroupState {}

export namespace MenuGroup {
  export type Props = MenuGroupProps;
  export type State = MenuGroupState;
}
