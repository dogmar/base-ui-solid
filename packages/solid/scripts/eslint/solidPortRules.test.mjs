/**
 * RuleTester coverage for the solid-port lint rules. Run with `pnpm test:tools` (Vitest doesn't
 * collect `scripts/`); the Solid CI job runs it before `pnpm lint:children`.
 */
import { RuleTester } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import solidPort from './solidPortRules.mjs';

// RuleTester registers its cases through `describe`/`it` when a test framework provides them.
if (typeof globalThis.describe !== 'function') {
  globalThis.describe = (_title, fn) => fn();
}
if (typeof globalThis.it !== 'function') {
  globalThis.it = (_title, fn) => fn();
}

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  // Defines the `solid-port/*` names that `eslint-disable` comments in the cases refer to.
  plugins: { 'solid-port': solidPort },
  // Only the rule under test should report; ESLint's own unused-directive notice is not ours.
  linterOptions: { reportUnusedDisableDirectives: 'off' },
});

const { rules } = solidPort;
const solidImports = "import { children, createMemo, untrack, Show } from 'solid-js';\n";

ruleTester.run('resolve-children', rules['resolve-children'], {
  valid: [
    // A single pass-through.
    `${solidImports}function Part(props) { return <div>{props.children}</div>; }`,
    // Resolved through children(), then read freely.
    `${solidImports}function Part(props) {
      const resolved = children(() => props.children);
      const label = createMemo(() => (resolved() == null ? 'none' : resolved()));
      return <div>{label()}</div>;
    }`,
    // A memo that only reads the getter, kept for a render function prop.
    `${solidImports}function Part(props) {
      const raw = createMemo(() => props.children as unknown);
      const label = createMemo(() => (typeof raw() === 'function' ? raw()(1) : raw()));
      return <div>{label()}</div>;
    }`,
    // A fallback uses the value it reads, once.
    `${solidImports}function Part(props) { return <div>{props.children ?? <b />}</div>; }`,
    // An aliased children() import.
    `import { children as resolveChildren } from 'solid-js';
    function Part(props) { const c = resolveChildren(() => props.children); return c() ?? <span />; }`,
    // Reads in branches that never both run.
    `${solidImports}function Part(props, flag) {
      return flag ? untrack(() => props.children) : <section>{untrack(() => props.children)}</section>;
    }`,
    // A getter in a props entry: the engine reads it once.
    `${solidImports}function Part(componentProps) {
      return useRenderElement('div', componentProps, { props: [{ get children() { return componentProps.children; } }] });
    }`,
    // A helper used once.
    `${solidImports}function Part(props) {
      const content = () => <section>{props.children}</section>;
      return <div>{content()}</div>;
    }`,
    // \`.children\` of a plain function's parameter (a DOM element's HTMLCollection).
    `function collect(parent) { return [...parent.children, ...parent.children]; }`,
    // A hook's parameters object counts as props.
    `${solidImports}function useThing(parameters) { return <div>{parameters.children}</div>; }`,
    // `.children` on something that is not the component's props parameter.
    `${solidImports}function Part(props) { const entry = { children: 1 }; return entry.children + entry.children; }`,
    // Escape hatch with a reason.
    `${solidImports}function Part(props) {
      const label = createMemo(() => {
        // solid-port-ignore resolve-children -- rebuilt on purpose for each key
        return props.children;
      });
      return <div>{label()}</div>;
    }`,
  ],
  invalid: [
    {
      code: `${solidImports}function Part(props) {
        const children = untrack(() => props.children);
        return typeof children === 'function' ? children() : props.children;
      }`,
      errors: [{ messageId: 'multipleReads' }],
    },
    {
      code: `${solidImports}function Part(props) {
        const label = createMemo(() => props.children ?? 'none');
        return <div>{label()}</div>;
      }`,
      errors: [{ messageId: 'inComputation' }],
    },
    {
      code: `${solidImports}function Part(props) { return props.children == null ? <span /> : <b />; }`,
      errors: [{ messageId: 'inspected' }],
    },
    {
      code: `${solidImports}function useThing(parameters) {
        const view = createMemo(() => <div>{parameters.children}</div>);
        return view;
      }`,
      errors: [{ messageId: 'inComputation' }],
    },
    {
      // A helper that reads children, called from the element and from a memo.
      code: `${solidImports}function Part(ctx, props) {}
      function Action(componentProps) {
        const computed = () => ctx.actionChildren ?? componentProps.children;
        const shouldRender = createMemo(() => computed() != null);
        return <Show when={shouldRender()}><button>{computed()}</button></Show>;
      }`,
      errors: [{ messageId: 'helperUsedRepeatedly' }],
    },
    {
      // A directive without a reason does not suppress the report.
      code: `${solidImports}function Part(props) {
        // solid-port-ignore resolve-children
        return props.children == null ? <span /> : <b />;
      }`,
      errors: [{ messageId: 'inspected' }],
    },
    {
      // A directive that suppresses nothing is reported.
      code: `${solidImports}function Part(props) {
        // solid-port-ignore resolve-children -- no longer needed
        return <div>{props.children}</div>;
      }`,
      errors: [{ messageId: 'unusedIgnore' }],
    },
  ],
});

ruleTester.run('no-thunk-children', rules['no-thunk-children'], {
  valid: [
    `const items = [<Show when={open()}><span /></Show>, props.children];`,
    // Arrows with parameters are render callbacks, not thunks.
    `const renderers = [(item) => <span>{item}</span>];`,
    `const values = [() => 1];`,
  ],
  invalid: [
    {
      code: `const items = [() => <Show when={open()}><span /></Show>, props.children];`,
      errors: [{ messageId: 'thunk' }],
    },
    {
      code: `const items = [() => <></>];`,
      errors: [{ messageId: 'thunk' }],
    },
  ],
});

const webImports = "import { Portal } from '@solidjs/web';\nimport { children } from 'solid-js';\n";

ruleTester.run('portal-children', rules['portal-children'], {
  valid: [
    `${webImports}function P(props) { const c = children(() => props.children); return <Portal>{c()}</Portal>; }`,
    // A different component named Portal.
    `import { Portal } from './MyPortal';
    function P(props) { return <Portal>{props.children}</Portal>; }`,
  ],
  invalid: [
    {
      code: `${webImports}function P(componentProps) { return <Portal mount={node}>{componentProps.children}</Portal>; }`,
      errors: [{ messageId: 'direct' }],
    },
  ],
});

ruleTester.run('valid-ignore', rules['valid-ignore'], {
  valid: [
    '// solid-port-ignore resolve-children -- the reads are in exclusive branches\nconst a = 1;',
    '// solid-port-ignore resolve-children, portal-children -- both apply here\nconst a = 1;',
    // Other eslint-disable comments are none of this rule's business.
    '// eslint-disable-next-line no-console\nconsole.log(1);',
  ],
  invalid: [
    {
      code: '// solid-port-ignore resolve-children\nconst a = 1;',
      errors: [{ messageId: 'missingReason' }],
    },
    {
      code: '// solid-port-ignore resolve-childrens -- typo\nconst a = 1;',
      errors: [{ messageId: 'unknownRule' }],
    },
    {
      code: '// solid-port-ignore -- no rule\nconst a = 1;',
      errors: [{ messageId: 'missingRule' }],
    },
    {
      code: '// eslint-disable-next-line solid-port/resolve-children\nconst a = 1;',
      errors: [{ messageId: 'eslintDisable' }],
    },
  ],
});

console.log('solid-port rules: all RuleTester cases passed');
