// Imported first by every test of the program: it then begins from the frozen facts beside this file, not from today's.
import { fileURLToPath } from "node:url";
process.env.ROUTES_SEED = fileURLToPath(new URL("./v2/registry.json", import.meta.url));
// When what we hold grows, copy data/ and v2/ here again.
