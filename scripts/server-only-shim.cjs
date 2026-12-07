/**
 * Allows `tsx` scripts to import server modules that use the `server-only`
 * package (which throws outside a React Server Component bundler).
 *
 * Used only by developer scripts, never by the app runtime.
 */

/* eslint-disable @typescript-eslint/no-require-imports */

const Module = require("node:module");

const originalLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  if (request === "server-only") return {};
  return originalLoad.call(this, request, parent, isMain);
};
