// The page that connects AI tools: tick what you use, copy one line, paste it once. One file, data/integrations.json, says it for the page, its plain version and the tests.
import { readFileSync } from "node:fs";
import { esc } from "../site/view.js";

export interface Tool { id: string; name: string; depth: "hand_over" | "ask" | "native"; by: "line" | "link" | "native"; guide?: string; link?: string; code?: string; /** The company's own page that gives the form of its link. */ source?: string }
export const JOINS = JSON.parse(readFileSync(new URL("../data/integrations.json", import.meta.url), "utf8")) as { depths: Record<Tool["depth"], [string, string]>; tools: Tool[] };
const by = (how: Tool["by"]) => JOINS.tools.filter((t) => t.by === how);
const RUN = { command: "npx", args: ["-y", "routes.sh", "mcp"] }, SAY = "Which of your AIs may do a job, what is left, and what could go on";
/** The company's own form of link, with how to start Routes put in. It carries nothing else. */
export const linkOf = (t: Tool) => t.link!.replace("{named}", encodeURIComponent(JSON.stringify({ name: "routes", ...RUN }))).replace("{entry}", encodeURIComponent(JSON.stringify(RUN))).replace("{entry64}", encodeURIComponent(Buffer.from(JSON.stringify(RUN)).toString("base64"))).replace("{what}", encodeURIComponent(SAY));
export const lineFor = (ids: string[]) => `curl -fsSL https://routes.sh/install | sh${ids.length ? ` -s -- ${ids.join(" ")}` : ""}`;
const FIRST = by("line").filter((t) => t.depth === "hand_over").map((t) => t.id), SPOKEN = "Set up routes.sh for me, so that my work goes on when you run out.";
const LEAD = "Tick the AI tools you use. Copy one line and paste it once. From then on, when one runs out, another can carry on.";
const DOES = ["It puts Routes in your home folder, and adds it to the tools you ticked. One that isn't on your computer is passed over.", "It needs no account, no key and no password. Each tool stays signed in by you, as it is now.", "To take it all out again: routes disconnect"];
const words = (w: string, id = "") => `<div class="words"${id ? ` id="${id}"` : ""}><code>${esc(w)}</code><button type="button" class="copy" data-text="${esc(w)}">Copy</button></div>`;
export const connectPage = () => `<div class="wrap joins"><h1>Connect your AI tools</h1><p class="lead">${LEAD}</p>
<form class="join"><fieldset><legend class="hide">The AI tools you use</legend><ul>${by("line").map((t) => `<li><label><input type="checkbox" name="tool" value="${t.id}"${FIRST.includes(t.id) ? " checked" : ""}><span>${esc(t.name)}</span></label><span${t.depth === "hand_over" ? ' class="hands"' : ""}>${JOINS.depths[t.depth][0]}</span><a href="${t.guide}">Guide</a></li>`).join("")}</ul></fieldset></form>
${words(lineFor(FIRST), "join-line")}<p class="quiet">For a Mac or Linux terminal, with Node.js 22.18 or later. <a href="/install">Read the script</a></p>
<ul class="join-does">${DOES.map((x) => `<li>${esc(x).replace("routes disconnect", "<code>routes disconnect</code>")}</li>`).join("")}</ul>
<h2>Or say it to your AI</h2>${words(SPOKEN)}<p class="quiet">It does the steps, and asks before it changes anything.</p>
<h2>Add it with a click</h2><p>These open the app itself, which asks you first. They ask Routes, and can't hand work over yet. Each needs Node.js.</p><p class="clicks">${by("link").map((t) => `<a href="${esc(linkOf(t))}" rel="noopener">Add to ${esc(t.name)}</a>`).join("")}</p>
<h2>Nothing to connect</h2><p>Routes works on its own. Whatever can run a command can use it, with no integration at all.</p><table class="stack"><thead><tr><th scope="col">Using it from</th><th scope="col">What to run</th><th scope="col"></th></tr></thead><tbody>${by("native").map((t) => `<tr><th scope="row">${esc(t.name)}</th><td data-l="What to run"><code>${esc(t.code!)}</code></td><td><a href="${t.guide}">How</a></td></tr>`).join("")}</tbody></table>
<h2>What each can do</h2><dl class="does">${(["hand_over", "ask"] as const).map((d) => `<div><dt>${JOINS.depths[d][0]}</dt><dd>${esc(JOINS.depths[d][1])}</dd></div>`).join("")}</dl><p><a href="/works-with/">Every tool, part by part</a>. Yours isn't here? <a href="/docs/plug/">Plug it in</a>, or <a href="https://github.com/reynolds-uk/routes/blob/main/data/integrations.json" rel="noopener">add it to the list</a>.</p></div>`;
export const connectMd = () => `# Connect your AI tools

One line sets up Routes and the AI tools somebody uses. Put only the ones they use. One that isn't on the machine is passed over. It asks for no key, account or password. Ask the person before you run it, because it changes the settings of those tools.

\`\`\`sh by-hand
${lineFor(FIRST)}
\`\`\`

| Tool | Its word in the line | What it can do then |
|---|---|---|
${by("line").map((t) => `| [${t.name}](${t.guide!.slice(0, -1)}.md) | \`${t.id}\` | ${JOINS.depths[t.depth][0]} |`).join("\n")}

${(["hand_over", "ask"] as const).map((d) => `- **${JOINS.depths[d][0]}**: ${JOINS.depths[d][1]}`).join("\n")}

What it changes is listed as it goes. To take it out: \`routes disconnect\`.

## With a click

These have a link of their own that opens the app, which asks first: ${by("link").map((t) => `[${t.name}](${linkOf(t)})`).join(", ")}. They can ask Routes, and need Node.js.

## Nothing to connect

| Using it from | What to run | Guide |
|---|---|---|
${by("native").map((t) => `| ${t.name} | \`${t.code}\` | [How](${t.guide!.slice(0, -1)}.md) |`).join("\n")}

The same as data: [integrations.json](/v2/integrations.json).
`;
