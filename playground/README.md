# Playgrounds

The React and Solid playgrounds live alongside each other, like their component packages:

| Implementation | App              | Development                             | Docs export          |
| -------------- | ---------------- | --------------------------------------- | -------------------- |
| React          | `vite-app`       | `pnpm -C playground/vite-app dev`       | `/vite-playground/`  |
| Solid          | `solid-vite-app` | `pnpm -C playground/solid-vite-app dev` | `/solid-playground/` |

Run commands from the repository root. `pnpm docs:build` exports both apps to separate directories. The existing `pnpm playground:build:export` command builds React; `pnpm playground:solid:build:export` builds Solid.

Keep corresponding files and performance experiments in the same relative locations to make upstream React changes easy to port. The Solid gallery also imports the React documentation demos' CSS Modules directly. See each app's README for production preview, profiling, and testing instructions.
