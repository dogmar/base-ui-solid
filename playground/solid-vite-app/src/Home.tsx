import { For } from 'solid-js';
import { routes } from './routes';

export function Home() {
  return (
    <>
      <h1 class="text-2xl font-semibold">Component gallery</h1>
      <p>
        Examples run against the local @base-ui/solid source. Select a component to exercise it.
      </p>
      <nav aria-label="Examples">
        <ul class="grid gap-3 sm:grid-cols-3">
          <For each={routes}>
            {(entry) => (
              <li>
                <a class="underline" href={`#${entry.path}`}>
                  {entry.label}
                </a>
              </li>
            )}
          </For>
        </ul>
      </nav>
    </>
  );
}
