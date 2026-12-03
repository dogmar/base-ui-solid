import { describe, expect, it } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { render } from '@solidjs/testing-library';
import { PopupTreeContext, PopupTreeNode } from '../tree/PopupTree';
import { PopupTreeRegistry } from '../tree/PopupTreeRegistry';
import { useFloatingRootStore } from './useFloatingRootStore';
import type { FloatingRootStore } from './FloatingRootStore';

describe('useFloatingRootStore', () => {
  function Test(props: { anchor: Element | null; onStore: (store: FloatingRootStore) => void }) {
    const store = useFloatingRootStore({
      elements: {
        get anchor() {
          return props.anchor;
        },
      },
    });
    props.onStore(store);
    return null;
  }

  it('follows the anchor when it changes after the first render', () => {
    const first = document.createElement('button');
    const second = document.createElement('button');
    let store: FloatingRootStore | undefined;
    const onStore = (value: FloatingRootStore) => {
      store = value;
    };
    const [anchor, setAnchor] = createSignal<Element | null>(first);

    render(() => <Test anchor={anchor()} onStore={onStore} />);
    flush();
    expect(store?.select('anchor')).toBe(first);

    setAnchor(second);
    flush();

    expect(store?.select('anchor')).toBe(second);
    expect(store?.select('anchorElement')).toBe(second);
  });

  describe('popup tree membership', () => {
    function Membership(props: {
      nodeId: string | undefined;
      onRender: (values: [PopupTreeRegistry | null, string | undefined, string | null]) => void;
    }) {
      const store = useFloatingRootStore({
        get nodeId() {
          return props.nodeId;
        },
      });
      props.onRender([
        store.select('popupTree'),
        store.select('popupNodeId'),
        store.select('popupParentNodeId'),
      ]);
      return null;
    }

    it('reads its tree, node id and parent on the first render', () => {
      const tree = new PopupTreeRegistry();
      const renders: Array<[PopupTreeRegistry | null, string | undefined, string | null]> = [];

      render(() => (
        <PopupTreeContext value={tree}>
          <PopupTreeNode id="parent">
            <Membership nodeId="own" onRender={(values) => renders.push(values)} />
          </PopupTreeNode>
        </PopupTreeContext>
      ));
      flush();

      expect(renders[0]).toEqual([tree, 'own', 'parent']);
    });

    it('follows a node id that changes after the first render', () => {
      let store: FloatingRootStore | undefined;
      function NodeIdTest(props: { nodeId: string }) {
        store = useFloatingRootStore({
          get nodeId() {
            return props.nodeId;
          },
        });
        return null;
      }

      const [nodeId, setNodeId] = createSignal('first');
      render(() => <NodeIdTest nodeId={nodeId()} />);
      flush();
      expect(store?.select('popupNodeId')).toBe('first');

      setNodeId('second');
      flush();

      expect(store?.select('popupNodeId')).toBe('second');
    });

    it('follows the tree and parent it renders in', () => {
      let store: FloatingRootStore | undefined;
      function Membership() {
        store = useFloatingRootStore({});
        return null;
      }
      function Test2(props: { tree: PopupTreeRegistry; parentId: string }) {
        return (
          <Show when={props.tree} keyed>
            {(tree) => (
              <PopupTreeContext value={tree}>
                <PopupTreeNode id={props.parentId}>
                  <Membership />
                </PopupTreeNode>
              </PopupTreeContext>
            )}
          </Show>
        );
      }
      const first = new PopupTreeRegistry();
      const second = new PopupTreeRegistry();
      const [tree, setTree] = createSignal(first);
      const [parentId, setParentId] = createSignal('first-parent');

      render(() => <Test2 tree={tree()} parentId={parentId()} />);
      flush();
      expect(store?.select('popupTree')).toBe(first);
      expect(store?.select('popupParentNodeId')).toBe('first-parent');

      setTree(second);
      setParentId('second-parent');
      flush();

      expect(store?.select('popupTree')).toBe(second);
      expect(store?.select('popupParentNodeId')).toBe('second-parent');
    });
  });
});
