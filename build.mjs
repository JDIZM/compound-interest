import { build } from "esbuild";
import npmdts from "npm-dts";
const { Generator } = npmdts;

new Generator({
  entry: "./index.ts",
  // Only the library's own files: the config files would pull vite into the published types.
  tsc: "-p tsconfig.types.json",
  output: "./dist/index.d.ts"
}).generate();

const sharedConfig = {
  entryPoints: ["./index.ts"],
  bundle: true,
  minify: true,
  sourcemap: true
};

build({
  ...sharedConfig,
  platform: "node",
  outfile: "./dist/index.js",
  format: "cjs",
  target: "node18"
});

build({
  ...sharedConfig,
  outfile: "./dist/index.esm.js",
  platform: "neutral",
  format: "esm",
  target: "es2022"
});
