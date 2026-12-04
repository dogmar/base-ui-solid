import { Errored, Show } from "solid-js";
import { Portal, render } from "@solidjs/web";

function Thrower() {
  throw new Error("boom");
}

// A component inside <Portal> throws, and <Errored> outside the portal catches it.
export function mount(container) {
  return render(
    () => (
      <Errored fallback={(error) => <p>Fallback: {error().message}</p>}>
        <Portal>
          <Show when>
            <Thrower />
          </Show>
        </Portal>
      </Errored>
    ),
    container,
  );
}
