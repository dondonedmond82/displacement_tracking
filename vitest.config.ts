import { defineConfig } from "vitest/config";
// Starting the embedded PostGIS can take a while on a slow or busy computer.
export default defineConfig({ test: { hookTimeout: 120_000, testTimeout: 60_000 } });
