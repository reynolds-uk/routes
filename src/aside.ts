// An empty folder of Routes' own, where it starts an AI program only to ask it something, such as what is left.
// Asked from anywhere else, that program would look like an AI at work in a project, and hold a handover up. The temporary folder won't do: people work there too.
import { mkdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
export function aside(): string { const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "asking"); try { mkdirSync(d, { recursive: true, mode: 0o700 }); return d; } catch { return tmpdir(); } }
