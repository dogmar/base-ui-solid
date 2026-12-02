import { createSignal, onCleanup, Show } from 'solid-js';
import { render, Dynamic } from '@solidjs/web';
import { Home } from './Home';
import { routes } from './routes';
import type { RouteEntry } from './routes';
import './index.css';

function readPath() {
  const path = location.hash.slice(1) || '/';
  const redirect = routes.find((route) => route.type === 'redirect' && route.path === path);
  if (redirect?.type === 'redirect') {
    history.replaceState(history.state, '', `#${redirect.to}`);
    return redirect.to;
  }
  return path;
}

function App() {
  const [path, setPath] = createSignal(readPath());
  const navigate = () => setPath(readPath());
  window.addEventListener('hashchange', navigate);
  onCleanup(() => window.removeEventListener('hashchange', navigate));
  const entry = () =>
    routes.find(
      (route): route is Extract<RouteEntry, { type: 'route' }> =>
        route.type === 'route' && route.path === path(),
    );

  return (
    <div class="min-h-screen bg-gray-50 text-gray-900">
      <header class="border-b border-gray-200">
        <a
          class="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4 text-lg font-semibold"
          href="#/"
        >
          <img src={`${import.meta.env.BASE_URL}base-ui-logo.svg`} alt="" width="24" height="24" />
          Base UI Solid playground
        </a>
      </header>
      <main class="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <Show when={path() !== '/'} fallback={<Home />}>
          <a href="#/" class="underline">
            All components
          </a>
          <Show when={entry()} keyed fallback={<h1>Not found</h1>}>
            {(route) => (
              <>
                <h1 class="text-2xl font-semibold">{route.label}</h1>
                <p>
                  Try pointer and keyboard interaction: Tab, arrow keys, Enter, Space, and Escape.
                </p>
                <div class="demo">
                  <Dynamic component={route.component} />
                </div>
              </>
            )}
          </Show>
        </Show>
      </main>
    </div>
  );
}

// Match React's opt-in profiling build; normal production bundles omit the adapter.
if (import.meta.env.SOLID_PROFILING) {
  const { enablePerformanceTracks } = await import('@solidjs/web/performance-tracks');
  const stop = enablePerformanceTracks({ rich: true });
  import.meta.hot?.dispose(stop);
}

render(() => <App />, document.getElementById('root')!);
