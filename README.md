# `Portal` throws on unmount after an error boundary catches a throw inside it

`solid-js` 2.0.4, `@solidjs/web` 2.0.4.

`src/repro.jsx` renders a component that throws inside `<Portal><Show when>`, under an `<Errored>`
boundary. `src/index.jsx` mounts it, disposes the tree, and shows expected and actual results on the page:

- **Actual:** `dispose() threw NotFoundError: ...`, and two empty text nodes stay in `<body>`.
- **Expected:** `dispose(): ok`, and none stay.

`vite.config.js` compiles the JSX with `@solidjs/compiler`. On StackBlitz the compiler's native
binary can't load, so it falls back to its WebAssembly build, `@solidjs/compiler-wasm32-wasi`,
which is installed as a direct dependency for that reason.
