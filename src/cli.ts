#!/usr/bin/env node
// Where `routes` begins. Node.js is asked to keep what it has made of the program, so that the next start is quicker, and then the program itself is read.
import { enableCompileCache } from "node:module";
if (!process.env.ROUTES_TRY) try { enableCompileCache?.(); } catch { /* it only takes a little longer */ }
await import("./command.ts");
