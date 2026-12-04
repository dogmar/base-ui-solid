import { transformAsync } from "@solidjs/compiler";
import { defineConfig } from "vite";

// Compiles JSX with Solid's compiler directly. `@solidjs/vite-plugin` needs Vite 8, whose
// bundler is another native binary. `@solidjs/compiler` falls back to its WebAssembly build
// (`@solidjs/compiler-wasm32-wasi`) where the native binary can't load, as on StackBlitz.
function solidJsx() {
  return {
    name: "solid-jsx",
    enforce: "pre",
    async transform(code, id) {
      // Skip `?raw` and other query imports: they are not JSX modules.
      if (id.includes("?") || !id.endsWith(".jsx")) return null;
      const result = await transformAsync(code, {
        filename: id,
        generate: "dom",
        dev: false,
        sourceMap: true,
      });
      return { code: result.code, map: result.map ?? null };
    },
  };
}

export default defineConfig({
  plugins: [solidJsx()],
});
