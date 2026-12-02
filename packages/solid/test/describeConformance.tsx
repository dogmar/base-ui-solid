import { describe } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { render as testingLibraryRender } from '@solidjs/testing-library';
import { testPropForwarding } from './conformanceTests/propForwarding';
import { testRefForwarding } from './conformanceTests/refForwarding';
import { testRenderProp } from './conformanceTests/renderProp';
import { testClassName } from './conformanceTests/className';

// Solid has no cloneElement: a factory applies the test props before creating the part.
export type ConformantElement = (props: Record<string, unknown>) => JSX.Element;

export interface BaseUiConformanceTestsOptions {
  render: (
    element: () => JSX.Element,
  ) => ReturnType<typeof testingLibraryRender> | Promise<ReturnType<typeof testingLibraryRender>>;
  refInstanceof: abstract new (...args: any[]) => unknown;
  testRenderPropWith?: keyof JSX.IntrinsicElements | undefined;
  button?: boolean | undefined;
  wrappingAllowed?: boolean | undefined;
}

export function describeConformance(
  minimalElement: ConformantElement,
  getOptions: () => BaseUiConformanceTestsOptions,
) {
  describe('Base UI component API', () => {
    const getSettledOptions = (): BaseUiConformanceTestsOptions => {
      const options = getOptions();
      return {
        ...options,
        async render(element) {
          const result = await options.render(element);
          flush();
          await Promise.resolve();
          flush();
          return result;
        },
      };
    };
    testPropForwarding(minimalElement, getSettledOptions);
    testRefForwarding(minimalElement, getSettledOptions);
    testRenderProp(minimalElement, getSettledOptions);
    testClassName(minimalElement, getSettledOptions);
    const { button = false, testRenderPropWith } = getOptions();
    if (button && testRenderPropWith === 'button') {
      describe('with a non-native button', () => {
        const getNonNativeOptions = (): BaseUiConformanceTestsOptions => ({
          ...getSettledOptions(),
          testRenderPropWith: 'div',
        });
        testPropForwarding(minimalElement, getNonNativeOptions);
        testRenderProp(minimalElement, getNonNativeOptions);
      });
    }
  });
}
