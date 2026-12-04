// Runs the repro in ./repro.jsx and reports expected vs. actual on the page.
import { mount } from "./repro.jsx";
import source from "./repro.jsx?raw";

const app = document.getElementById("app");
const emptyTextNodesInBody = () =>
  Array.from(document.body.childNodes).filter(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent === "",
  ).length;

const nodesBefore = emptyTextNodesInBody();
const dispose = mount(app);
const rendered = app.innerHTML;

let disposeError = null;
try {
  dispose();
} catch (error) {
  disposeError = error;
  console.error("dispose() threw:", error);
}
const leftover = emptyTextNodesInBody() - nodesBefore;

const rows = [
  {
    step: "1. Render",
    expected: "The <Errored> fallback shows: <p>Fallback: boom</p>",
    actual: rendered,
    pass: rendered === "<p>Fallback: boom</p>",
  },
  {
    step: "2. Call dispose()",
    expected: "Returns without throwing",
    actual: disposeError
      ? `Throws ${disposeError.name}: ${disposeError.message}`
      : "Returned without throwing",
    pass: disposeError === null,
  },
  {
    step: "3. Check <body> after dispose()",
    expected: "Portal removed its 2 empty text-node markers: 0 left",
    actual: `${leftover} left`,
    pass: leftover === 0,
  },
];

const reproduced = rows.some((row) => !row.pass);
const verdict = document.getElementById("verdict");
verdict.className = reproduced ? "fail" : "pass";
verdict.textContent = reproduced
  ? "Bug reproduced: Portal's cleanup throws when the tree is disposed, and leaves its markers in <body>."
  : "Not reproduced: dispose() completed and Portal cleaned up.";

const tbody = document.getElementById("results");
for (const row of rows) {
  const tr = tbody.insertRow();
  for (const text of [row.step, row.expected, row.actual, row.pass ? "OK" : "WRONG"]) {
    tr.insertCell().textContent = text;
  }
  tr.className = row.pass ? "pass" : "fail";
}

document.getElementById("source").textContent = source;
