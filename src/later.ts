// Parts of Node.js that take a while to load and that most runs never use. Each is loaded when it is first called.
import type * as Child from "node:child_process";
import type * as Crypto from "node:crypto";

const child = () => process.getBuiltinModule("node:child_process"), crypto = () => process.getBuiltinModule("node:crypto");
export const spawnSync = ((...a: Parameters<typeof Child.spawnSync>) => child().spawnSync(...a)) as typeof Child.spawnSync;
export const spawn = ((...a: Parameters<typeof Child.spawn>) => child().spawn(...a)) as typeof Child.spawn;
export const createHash = ((...a: Parameters<typeof Crypto.createHash>) => crypto().createHash(...a)) as typeof Crypto.createHash;
