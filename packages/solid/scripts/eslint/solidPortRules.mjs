/**
 * Lint rules for the Solid port's `children` handling (see PORTING.md rules 31, 32 and 32a).
 *
 * A compiled JSX children getter builds its nodes on every read, so a component that reads
 * `props.children` twice, inspects it, or reads it inside a computation that re-runs builds its
 * children more than once. Solid's `children(() => props.children)` resolves them once.
 *
 * Escape hatch: when a report is a false positive, put a directive on the line before the reported
 * code (or at the end of that line) with a reason:
 *
 *   // solid-port-ignore resolve-children -- the two reads are in branches that never both run
 *
 * The reason is required, a directive that no longer suppresses anything is reported as unused,
 * and plain `eslint-disable` comments for these rules are rejected in favor of the directive.
 */

const PLUGIN = 'solid-port';
const RULE_NAMES = ['resolve-children', 'no-thunk-children', 'portal-children', 'valid-ignore'];
const DIRECTIVE = /^\s*solid-port-ignore\b(.*)$/s;
const COMPUTATIONS = new Set([
  'createMemo',
  'createRenderEffect',
  'createEffect',
  'createComputed',
  'createReaction',
  'createTrackedEffect',
]);

/** Parses `solid-port-ignore <rule> -- <reason>` comments. */
function parseDirectives(sourceCode) {
  const directives = [];
  for (const comment of sourceCode.getAllComments()) {
    const match = DIRECTIVE.exec(comment.value);
    if (!match) {
      continue;
    }
    const [head, ...reasonParts] = match[1].split(' -- ');
    directives.push({
      comment,
      rules: head
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean),
      reason: reasonParts.join(' -- ').trim(),
    });
  }
  return directives;
}

/**
 * Wraps `context.report` so a well-formed directive for `ruleName` on the reported line, or the
 * line before it, suppresses the report. At the end of the file, the rule reports its own
 * directives that suppressed nothing.
 */
function createReporter(context, ruleName) {
  const directives = parseDirectives(context.sourceCode).filter(
    (directive) => directive.rules.includes(ruleName) && directive.reason,
  );
  const used = new Set();

  function report(descriptor) {
    const line = descriptor.node.loc.start.line;
    const directive = directives.find((candidate) => {
      const { start, end } = candidate.comment.loc;
      return end.line === line - 1 || start.line === line;
    });
    if (directive) {
      used.add(directive);
      return;
    }
    context.report(descriptor);
  }

  function reportUnused() {
    for (const directive of directives) {
      if (!used.has(directive)) {
        context.report({
          loc: directive.comment.loc,
          messageId: 'unusedIgnore',
          data: { rule: ruleName },
        });
      }
    }
  }

  return { report, reportUnused };
}

const unusedIgnoreMessage =
  'This `solid-port-ignore {{rule}}` no longer suppresses anything here; remove it.';

/** Local names imported from `source` as `imported`. */
function collectImports(node, source, imported, into) {
  if (node.source.value !== source) {
    return;
  }
  for (const specifier of node.specifiers) {
    if (specifier.type === 'ImportSpecifier' && specifier.imported.name === imported) {
      into.add(specifier.local.name);
    }
  }
}

/** The function whose first parameter is `name`, if `name` resolves to one. */
function findPropsFunction(sourceCode, node, name) {
  for (let scope = sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(name);
    if (!variable) {
      continue;
    }
    const def = variable.defs[0];
    if (def?.type !== 'Parameter') {
      return null;
    }
    const fn = def.node;
    const first = fn.params[0];
    if (first?.type !== 'Identifier' || first.name !== name) {
      return null;
    }
    // Only components and hooks take props: a capitalized or `use*` name, or a `*props` parameter.
    // Anything else (a DOM helper's `parent.children`) is not a children getter.
    return isComponentOrHook(fn) || /props$/i.test(name) ? fn : null;
  }
  return null;
}

function functionName(fn) {
  if (fn.id) {
    return fn.id.name;
  }
  const parent = fn.parent;
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name;
  }
  return null;
}

function isComponentOrHook(fn) {
  const name = functionName(fn);
  return name != null && (/^[A-Z]/.test(name) || /^use[A-Z]/.test(name));
}

function isFunction(node) {
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  );
}

function ancestorsOf(sourceCode, node) {
  return sourceCode.getAncestors(node);
}

/** Whether two reads sit in different branches of the same conditional, so only one runs. */
function mutuallyExclusive(sourceCode, a, b) {
  const ancestorsA = [...ancestorsOf(sourceCode, a), a];
  const ancestorsB = [...ancestorsOf(sourceCode, b), b];
  let index = 0;
  while (
    index < ancestorsA.length &&
    index < ancestorsB.length &&
    ancestorsA[index] === ancestorsB[index]
  ) {
    index += 1;
  }
  const common = ancestorsA[index - 1];
  if (common?.type !== 'ConditionalExpression' && common?.type !== 'IfStatement') {
    return false;
  }
  const branchA = ancestorsA[index];
  const branchB = ancestorsB[index];
  const branches = [common.consequent, common.alternate];
  return branches.includes(branchA) && branches.includes(branchB) && branchA !== branchB;
}

/** Skips wrappers that don't change what is read: `x as T`, `x!`, `x satisfies T`. */
function outerExpression(node) {
  let current = node;
  while (
    current.parent &&
    (current.parent.type === 'TSAsExpression' ||
      current.parent.type === 'TSNonNullExpression' ||
      current.parent.type === 'TSSatisfiesExpression')
  ) {
    current = current.parent;
  }
  return current;
}

/**
 * Whether `expression` is the whole body of a `createMemo` callback
 * (`createMemo(() => props.children)`). Such a memo reads the getter once and keeps the result,
 * like `children()`, but leaves a render function that declares no parameters uncalled.
 */
function isReadOnceMemo(expression, computations) {
  const callback = expression.parent;
  const call = callback?.parent;
  return (
    callback?.type === 'ArrowFunctionExpression' &&
    callback.body === expression &&
    callback.params.length === 0 &&
    call?.type === 'CallExpression' &&
    call.arguments[0] === callback &&
    call.callee.type === 'Identifier' &&
    call.callee.name === 'createMemo' &&
    computations.has('createMemo')
  );
}

/** Whether the value of `expression` is only inspected (compared, tested), not used. */
function isInspection(expression) {
  const parent = expression.parent;
  switch (parent.type) {
    case 'BinaryExpression':
      return ['==', '!=', '===', '!=='].includes(parent.operator);
    case 'UnaryExpression':
      return parent.operator === 'typeof' || parent.operator === '!';
    case 'LogicalExpression':
      // `children ?? x` and `children || x` use the value they read; `children && x` only tests it.
      return parent.left === expression && parent.operator === '&&';
    case 'ConditionalExpression':
    case 'IfStatement':
      return parent.test === expression;
    default:
      return false;
  }
}

const resolveChildren = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Resolve `props.children` once with `children()` when it is read more than once, inspected, or read inside a computation.',
    },
    schema: [],
    messages: {
      multipleReads:
        '`{{name}}.children` is read more than once in this component, and each read of a JSX children getter builds the children again. Resolve them once with `children(() => {{name}}.children)` from solid-js and use that accessor. (PORTING.md rule 32a)',
      inComputation:
        '`{{name}}.children` is read inside `{{computation}}`, which re-runs and rebuilds the children each time. Resolve them once with `children(() => {{name}}.children)` outside it. (PORTING.md rule 32a)',
      inspected:
        '`{{name}}.children` is inspected directly, which builds the children only to check them. Resolve them once with `children(() => {{name}}.children)` and inspect the accessor. (PORTING.md rule 32a)',
      helperUsedRepeatedly:
        '`{{name}}.children` is read inside `{{helper}}`, which {{how}}, so each call rebuilds the children. Resolve them once with `children(() => {{name}}.children)` and read that inside `{{helper}}`. (PORTING.md rule 32a)',
      unusedIgnore: unusedIgnoreMessage,
    },
  },
  create(context) {
    const { sourceCode } = context;
    const reporter = createReporter(context, 'resolve-children');
    const reportedHelpers = new Set();
    const childrenHelpers = new Set();
    const computations = new Set(COMPUTATIONS);
    const readsByFunction = new Map();

    function isInsideChildrenHelper(node) {
      return sourceCode
        .getAncestors(node)
        .some(
          (ancestor) =>
            ancestor.type === 'CallExpression' &&
            ancestor.callee.type === 'Identifier' &&
            childrenHelpers.has(ancestor.callee.name),
        );
    }

    function enclosingComputation(node, propsFunction) {
      const ancestors = sourceCode.getAncestors(node);
      for (let index = ancestors.length - 1; index >= 0; index -= 1) {
        const ancestor = ancestors[index];
        if (ancestor === propsFunction) {
          return null;
        }
        if (isFunction(ancestor)) {
          const call = ancestor.parent;
          if (
            call?.type === 'CallExpression' &&
            call.arguments.includes(ancestor) &&
            call.callee.type === 'Identifier' &&
            computations.has(call.callee.name)
          ) {
            return call.callee.name;
          }
        }
      }
      return null;
    }

    /**
     * A read inside a local helper (`const content = () => props.children ?? x`) runs once per
     * call: flag the helper when it is used from more than one place or called in a computation.
     */
    function checkHelper(node, name, propsFunction) {
      const helper = sourceCode
        .getAncestors(node)
        .reverse()
        .find((ancestor) => isFunction(ancestor) && ancestor !== propsFunction);
      const declarator = helper?.parent;
      if (
        !helper ||
        declarator?.type !== 'VariableDeclarator' ||
        declarator.init !== helper ||
        declarator.id.type !== 'Identifier' ||
        reportedHelpers.has(declarator)
      ) {
        return;
      }
      const variable = sourceCode.getDeclaredVariables(declarator)[0];
      const uses = (variable?.references ?? []).filter((reference) => reference.isRead());
      const inComputation = uses
        .map((use) => enclosingComputation(use.identifier, propsFunction))
        .find(Boolean);
      let how = null;
      if (inComputation) {
        how = `is called inside \`${inComputation}\``;
      } else if (uses.length > 1) {
        how = `is used in ${uses.length} places`;
      }
      if (how) {
        reportedHelpers.add(declarator);
        reporter.report({
          node,
          messageId: 'helperUsedRepeatedly',
          data: { name, helper: declarator.id.name, how },
        });
      }
    }

    return {
      ImportDeclaration(node) {
        collectImports(node, 'solid-js', 'children', childrenHelpers);
        for (const name of COMPUTATIONS) {
          collectImports(node, 'solid-js', name, computations);
        }
      },
      MemberExpression(node) {
        if (
          node.computed ||
          node.property.type !== 'Identifier' ||
          node.property.name !== 'children' ||
          node.object.type !== 'Identifier'
        ) {
          return;
        }
        if (node.parent.type === 'AssignmentExpression' && node.parent.left === node) {
          return;
        }
        const name = node.object.name;
        const propsFunction = findPropsFunction(sourceCode, node, name);
        if (!propsFunction || isInsideChildrenHelper(node)) {
          return;
        }

        const computation = isReadOnceMemo(outerExpression(node), computations)
          ? null
          : enclosingComputation(node, propsFunction);
        if (computation) {
          reporter.report({ node, messageId: 'inComputation', data: { name, computation } });
        } else if (isInspection(outerExpression(node))) {
          reporter.report({ node, messageId: 'inspected', data: { name } });
        } else {
          checkHelper(node, name, propsFunction);
        }

        const reads = readsByFunction.get(propsFunction) ?? [];
        reads.push({ node, name });
        readsByFunction.set(propsFunction, reads);
      },
      'Program:exit'() {
        for (const reads of readsByFunction.values()) {
          for (let later = 1; later < reads.length; later += 1) {
            const repeated = reads
              .slice(0, later)
              .some((earlier) => !mutuallyExclusive(sourceCode, earlier.node, reads[later].node));
            if (repeated) {
              reporter.report({
                node: reads[later].node,
                messageId: 'multipleReads',
                data: { name: reads[later].name },
              });
            }
          }
        }
        reporter.reportUnused();
      },
    };
  },
};

const noThunkChildren = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow zero-argument arrows returning JSX inside array literals.',
    },
    schema: [],
    messages: {
      thunk:
        'A zero-argument arrow returning JSX inside an array is called again whenever the array is resolved, rebuilding its nodes (and re-inserting its siblings, which can drop focus). Put the JSX in the array directly: components and compiled expressions are memos already. (PORTING.md rule 31)',
      unusedIgnore: unusedIgnoreMessage,
    },
  },
  create(context) {
    const reporter = createReporter(context, 'no-thunk-children');
    return {
      ArrayExpression(node) {
        for (const element of node.elements) {
          if (
            element?.type === 'ArrowFunctionExpression' &&
            element.params.length === 0 &&
            (element.body.type === 'JSXElement' || element.body.type === 'JSXFragment')
          ) {
            reporter.report({ node: element, messageId: 'thunk' });
          }
        }
      },
      'Program:exit'() {
        reporter.reportUnused();
      },
    };
  },
};

const portalChildren = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Read Solid `<Portal>` children through `children()`.',
    },
    schema: [],
    messages: {
      direct:
        'Read `<Portal>` children through `children(() => {{name}}.children)`. Portal inserts them from its apply phase, and a child that throws there under an error boundary leaves Portal a cleanup that throws on unmount (see the upstream canary in FloatingPortal.test.tsx and PORTING.md rule 31).',
      unusedIgnore: unusedIgnoreMessage,
    },
  },
  create(context) {
    const reporter = createReporter(context, 'portal-children');
    const portals = new Set();
    return {
      ImportDeclaration(node) {
        collectImports(node, '@solidjs/web', 'Portal', portals);
      },
      JSXElement(node) {
        const tag = node.openingElement.name;
        if (tag.type !== 'JSXIdentifier' || !portals.has(tag.name)) {
          return;
        }
        for (const child of node.children) {
          const expression = child.type === 'JSXExpressionContainer' ? child.expression : null;
          if (
            expression?.type === 'MemberExpression' &&
            !expression.computed &&
            expression.property.name === 'children'
          ) {
            const name = expression.object.type === 'Identifier' ? expression.object.name : 'props';
            reporter.report({ node: expression, messageId: 'direct', data: { name } });
          }
        }
      },
      'Program:exit'() {
        reporter.reportUnused();
      },
    };
  },
};

const validIgnore = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require `solid-port-ignore` directives to name a rule and give a reason, and require them instead of `eslint-disable` for solid-port rules.',
    },
    schema: [],
    messages: {
      missingReason: 'Say why the rule does not apply: `solid-port-ignore {{rules}} -- <reason>`.',
      unknownRule: '`{{rule}}` is not a solid-port rule. Known rules: {{known}}.',
      missingRule: 'Name the rule to ignore: `solid-port-ignore <rule> -- <reason>`.',
      eslintDisable:
        'Use `// solid-port-ignore <rule> -- <reason>` instead of `eslint-disable` for solid-port rules, so the reason is required and an unused directive is reported.',
    },
  },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const directive of parseDirectives(sourceCode)) {
          const loc = directive.comment.loc;
          if (directive.rules.length === 0) {
            context.report({ loc, messageId: 'missingRule' });
            continue;
          }
          for (const rule of directive.rules) {
            if (!RULE_NAMES.includes(rule)) {
              context.report({
                loc,
                messageId: 'unknownRule',
                data: { rule, known: RULE_NAMES.join(', ') },
              });
            }
          }
          if (!directive.reason) {
            context.report({
              loc,
              messageId: 'missingReason',
              data: { rules: directive.rules.join(' ') },
            });
          }
        }
        for (const comment of sourceCode.getAllComments()) {
          if (
            /^\s*eslint-disable(-next-line|-line)?\b/.test(comment.value) &&
            comment.value.includes(`${PLUGIN}/`)
          ) {
            context.report({ loc: comment.loc, messageId: 'eslintDisable' });
          }
        }
      },
    };
  },
};

export default {
  meta: { name: 'eslint-plugin-solid-port' },
  rules: {
    'resolve-children': resolveChildren,
    'no-thunk-children': noThunkChildren,
    'portal-children': portalChildren,
    'valid-ignore': validIgnore,
  },
};
