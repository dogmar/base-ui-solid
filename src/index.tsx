import { Errored, Show } from "solid-js";
import { Portal, render } from "@solidjs/web";

function Thrower(): never {
  throw new Error("boom");
}

const app = document.getElementById("app")!;
const result = document.getElementById("result")!;
const textNodesInBody = () =>
  Array.from(document.body.childNodes).filter(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent === "",
  ).length;

const before = textNodesInBody();

const dispose = render(
  () => (
    <Errored
      fallback={(error) => <p>Fallback: {(error() as Error).message}</p>}
    >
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
  lines.push(
    `dispose() threw ${(error as Error).name}: ${(error as Error).message}`,
  );
  console.error(error);
}
lines.push(`Empty text nodes left in <body>: ${textNodesInBody() - before}`);
result.textContent = lines.join("\n");
