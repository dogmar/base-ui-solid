/**
 * Checks for `auditReactChildren.mjs`. Run with `pnpm test:tools`.
 */
import assert from 'node:assert/strict';
import { classifySource } from './auditReactChildren.mjs';

function verdict(source, name) {
  const result = classifySource(source).find((entry) => entry.name === name);
  return result ? result.verdict : 'leave';
}

// A single pass-through needs nothing.
assert.equal(
  verdict('export function Part({ children }) { return <div>{children}</div>; }', 'Part'),
  'leave',
);
assert.equal(
  verdict(
    'export function Part(props) { return useRenderElement("div", props, { props: [{ children: props.children }] }); }',
    'Part',
  ),
  'leave',
);

// Inspected, or read more than once: wrap.
assert.equal(
  verdict(
    'export function Value({ children, value }) { return children == null ? value : children; }',
    'Value',
  ),
  'wrap',
);
assert.equal(
  verdict(
    'export function Root(props) { return typeof props.children === "function" ? props.children(1) : props.children; }',
    'Root',
  ),
  'wrap',
);

// Rendered into a portal: wrap.
assert.equal(
  verdict(
    'export function P({ children, node }) { return ReactDOM.createPortal(children, node); }',
    'P',
  ),
  'wrap',
);
assert.equal(
  verdict('export const P = ({ children }) => <FloatingPortal>{children}</FloatingPortal>;', 'P'),
  'wrap',
);

// Walks the element tree: manual.
assert.equal(
  verdict(
    'export function Item({ children }) { return React.isValidElement(children) ? children.props.children : children; }',
    'Item',
  ),
  'manual',
);

// Rendered inside a provider: flagged with the placement note.
const [provider] = classifySource(
  'export function Root({ children, value }) { const v = children == null; return <RootContext.Provider value={value}>{children}</RootContext.Provider>; }',
);
assert.equal(provider.verdict, 'wrap');
assert.equal(provider.insideProvider, true);

// forwardRef-wrapped components are analyzed too.
assert.equal(
  verdict(
    'export const Part = React.forwardRef(function Part(props, ref) { return props.children ?? null; });',
    'Part',
  ),
  'wrap',
);

console.log('auditReactChildren: all checks passed');
