// The JSX this code compiles from. It is written out by hand so the repro needs no compiler:
//
//   <Errored fallback={(error) => <p>Fallback: {error().message}</p>}>
//     <Portal>
//       <Show when>
//         <Thrower />
//       </Show>
//     </Portal>
//   </Errored>
import { Errored, Show } from "solid-js";
import { Portal, createComponent, render } from "@solidjs/web";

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
  () =>
    createComponent(Errored, {
      fallback: (error) => {
        const p = document.createElement("p");
        p.textContent = `Fallback: ${error().message}`;
        return p;
      },
      get children() {
        return createComponent(Portal, {
          get children() {
            return createComponent(Show, {
              when: true,
              get children() {
                return createComponent(Thrower, {});
              },
            });
          },
        });
      },
    }),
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
