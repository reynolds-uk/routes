#!/usr/bin/env node
// What the AI programs call, at each step of their work. Node.js is asked to keep what it has made of the program, because this runs often.
import { enableCompileCache } from "node:module";
try { enableCompileCache?.(); } catch { /* it only takes a little longer */ }
try { const { main } = await import("./listen.ts"); await main(...process.argv.slice(2)); } catch (e) { if (process.env.ROUTES_DEBUG) console.error(e); } finally { process.exitCode = 0; }
