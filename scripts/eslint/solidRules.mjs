import path from 'node:path';
import { fileURLToPath } from 'node:url';

const solidSource = fileURLToPath(new URL('../../packages/solid/src/', import.meta.url));

// A relative import from the package root or one of its public component barrels.
function isComponentImport(source, filename) {
  if (/^@base-ui\/solid(?:\/[a-z-]+)?$/.test(source)) {
    return true;
  }
  if (!source.startsWith('.')) {
    return false;
  }
  const relative = path.relative(solidSource, path.resolve(path.dirname(filename), source));
  return relative === '' || /^[a-z][a-z-]*$/.test(relative);
}

const noElementRender = {
  meta: {
    type: 'problem',
    schema: [],
    fixable: 'code',
    messages: {
      element:
        'Base UI Solid accepts a tag or a render callback. Move element props to the part after checking prop precedence, or use a callback that forwards props.',
    },
  },
  create(context) {
    const { sourceCode } = context;
    return {
      'JSXAttribute[name.name="render"]'(attribute) {
        const element = attribute.value?.expression;
        if (element?.type !== 'JSXElement' && element?.type !== 'JSXFragment') {
          return;
        }
        let name = attribute.parent.name;
        while (name.type === 'JSXMemberExpression') {
          name = name.object;
        }
        if (name.type !== 'JSXIdentifier' || !/^[A-Z]/.test(name.name)) {
          return;
        }
        let scope = sourceCode.getScope(attribute);
        while (scope && !scope.set.has(name.name)) {
          scope = scope.upper;
        }
        const definition = scope?.set.get(name.name)?.defs[0];
        if (
          definition?.type !== 'ImportBinding' ||
          !isComponentImport(definition.parent.source.value, context.filename)
        ) {
          return;
        }
        const tag = element.openingElement;
        context.report({
          node: attribute,
          messageId: 'element',
          fix(fixer) {
            // No child props, children, or comments to preserve. Limit the rewrite to
            // common HTML tags supported by the polymorphic overload.
            if (
              tag?.selfClosing &&
              tag.attributes.length === 0 &&
              tag.name.type === 'JSXIdentifier' &&
              /^(a|button|div|hr|input|label|li|section|span|ul)$/.test(tag.name.name) &&
              sourceCode.getCommentsInside(attribute.value).length === 0
            ) {
              return fixer.replaceText(attribute.value, `"${tag.name.name}"`);
            }
            return null;
          },
        });
      },
    };
  },
};

// The port uses componentProps as the parameter name for reactive component inputs.
const noSetupPropsDestructure = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      snapshot:
        'Destructuring componentProps here reads its getters once. Read the property where it is consumed and use omit for remaining props.',
    },
  },
  create(context) {
    return {
      'VariableDeclarator[id.type="ObjectPattern"][init.name="componentProps"]'(node) {
        const body = node.parent.parent;
        const fn = body.parent;
        if (
          body.type === 'BlockStatement' &&
          fn.type === 'FunctionDeclaration' &&
          /^[A-Z]/.test(fn.id?.name ?? '') &&
          fn.params[0]?.name === 'componentProps'
        ) {
          context.report({ node: node.id, messageId: 'snapshot' });
        }
      },
    };
  },
};

export default {
  rules: {
    'no-element-render': noElementRender,
    'no-setup-props-destructure': noSetupPropsDestructure,
  },
};
