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
            {(entry) => {
              if (entry.type === 'header') {
                return <li class="col-span-full font-semibold">{entry.label}</li>;
              }
              if (entry.type !== 'route' || !entry.showInNav) {
                return null;
              }
              return (
                <li>
                  <a class="underline" href={`#${entry.path}`}>
                    {entry.label}
                  </a>
                </li>
              );
            }}
          </For>
        </ul>
      </nav>
    </>
  );
}
