import { Errored, Show } from "solid-js";
import { Portal, render } from "@solidjs/web";

function Thrower() {
  throw new Error("boom");
}

const app = document.getElementById("app");
const result = document.getElementById("result");
const emptyTextNodesInBody = () =>
  Array.from(document.body.childNodes).filter(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent === "",
  ).length;

const before = emptyTextNodesInBody();

const dispose = render(
  () => (
    <Errored fallback={(error) => <p>Fallback: {error().message}</p>}>
      <Portal>
        <Show when>
          <Thrower />
        </Show>
      </Portal>
    </Errored>
  ),
  app,
);

const lines = [`Rendered: ${app.innerHTML}`];
try {
  dispose();
  lines.push("dispose(): ok");
} catch (error) {
  lines.push(`dispose() threw ${error.name}: ${error.message}`);
  console.error(error);
}
lines.push(
  `Empty text nodes left in <body>: ${emptyTextNodesInBody() - before}`,
);
result.textContent = lines.join("\n");
