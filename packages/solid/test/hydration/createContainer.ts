import { inject, onTestFinished } from 'vitest';

/** Install a fixture's server HTML and Solid's generated hydration bootstrap. */
export function createHydrationContainer(name: string) {
  const fixtures = JSON.parse(decodeURIComponent(inject('ssrFixtures')));
  const bootstrap = document.createElement('template');
  bootstrap.innerHTML = fixtures.bootstrap;
  // This is Solid's trusted server-generated bootstrap.
  // eslint-disable-next-line no-new-func
  new Function(bootstrap.content.querySelector('script')!.textContent!)();
  const container = document.createElement('div');
  container.innerHTML = fixtures[name];
  document.body.appendChild(container);
  onTestFinished(() => container.remove());
  return container;
}
