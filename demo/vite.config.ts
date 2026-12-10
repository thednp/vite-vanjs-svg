import { defineConfig } from "vite-plus";
import svg from "../src/index.mjs";

export default defineConfig({
  plugins: [svg()],
});
