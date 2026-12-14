/*
 * `node:sqlite` is missing from `module.builtinModules` in current Node
 * releases, so Vite cannot externalise it and tries to resolve an npm package
 * called "sqlite". Loading it through `createRequire` keeps the builtin out of
 * Vite's module graph.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sqlite = require("node:sqlite");

export const { DatabaseSync, StatementSync, Session, backup, constants } = sqlite;
export default sqlite;
