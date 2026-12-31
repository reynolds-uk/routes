// What a monthly plan costs, taken from two open projects that keep such prices, and written into data/plans/. Routes isn't the authority on prices:
// it holds them so that an answer can name one, says whose they are, and links to the company's page. What a plan allows is still read by us.
// Use: node tools/plan-prices.mjs <coding-plans folder> <ai-subscription-catalog folder> <day> [--weekly] [--notes file]
// Nothing is guessed: a price that is missing, that the two give differently, or that has more than doubled or halved is left as it was and told to a reader.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const A = "https://github.com/aetw-labs/coding-plans", B = "https://github.com/asecond001/ai-subscription-catalog";
/** Our size of a plan, then its name in each project: [file, name]. */
export const SAME = {
  "anthropic-claude-pro": [["claude-code", "Pro"], ["claude_code", "Claude Pro"]], "anthropic-claude-max": [["claude-code", "Max"], ["claude_code", "Claude Max 5x"]], "anthropic-claude-ultra": [["claude-code", "Ultra"], ["claude_code", "Claude Max 20x"]],
  "openai-chatgpt-go": [["codex", "Go"]], "openai-chatgpt-plus": [["codex", "Plus"], ["codex", "ChatGPT Plus / Codex"]], "openai-chatgpt-pro": [["codex", "Pro $100"], ["codex", "ChatGPT Pro 100 / Codex"]],
  "github-copilot-pro": [["github-copilot", "Pro"], ["github_copilot", "GitHub Copilot Pro"]], "github-copilot-pro-plus": [["github-copilot", "Pro+"], ["github_copilot", "GitHub Copilot Pro+"]], "github-copilot-max": [["github-copilot", "Max"], ["github_copilot", "GitHub Copilot Max"]],
  "google-ai-plus": [undefined, ["antigravity", "Google AI Plus"]], "google-ai-pro": [["google-antigravity", "Google AI Pro"], ["antigravity", "Google AI Pro"]], "google-ai-ultra": [["google-antigravity", "Google AI Ultra 5x"], ["antigravity", "Google AI Ultra 5x"]], "google-ai-ultra-20x": [["google-antigravity", "Google AI Ultra 20x"], ["antigravity", "Google AI Ultra 20x"]],
  "x-plus": [["cursor", "Plus"], ["cursor", "Cursor Plus"]], "x-premium": [["cursor", "Premium"], ["cursor", "Cursor Premium"]], "x-super": [["cursor", "Super"], ["cursor", "Cursor Super"]], "x-ultra": [["cursor", "Ultra"], ["cursor", "Cursor Ultra"]],
  "kimi-plus": [["kimi-code", "Plus"], ["kimi_code", "Kimi Plus"]], "kimi-pro": [["kimi-code", "Pro"], ["kimi_code", "Kimi Pro"]], "kimi-max": [["kimi-code", "Max"], ["kimi_code", "Kimi Max"]], "kimi-ultra": [undefined, ["kimi_code", "Kimi Ultra"]],
  "minimax-m-go": [undefined, ["minimax_code", "MiniMax M Plan Go"]], "minimax-m-explore": [undefined, ["minimax_code", "MiniMax M Plan Explore"]], "minimax-m-build": [undefined, ["minimax_code", "MiniMax M Plan Build"]], "minimax-m-scale": [undefined, ["minimax_code", "MiniMax M Plan Scale"]],
  "zai-glm-coding-lite": [["glm-coding-plan", "Lite"]], "zai-glm-coding-pro": [["glm-coding-plan", "Pro"]], "zai-glm-coding-max": [["glm-coding-plan", "Max"]],
  "alibaba-token-lite": [["qwen-code", "Token Plan Lite"]], "alibaba-token-essential": [["qwen-code", "Token Plan Essential"]], "alibaba-token-standard": [["qwen-code", "Token Plan Standard"]], "alibaba-token-pro": [["qwen-code", "Token Plan Pro"]],
};
const json = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return undefined; } }, price = (n) => typeof n === "number" && n > 0 && n < 1e4 ? Math.round(n * 100) / 100 : undefined, date = (d) => /^\d{4}-\d\d-\d\d/.test(d ?? "") ? d.slice(0, 10) : undefined;
/** What the two say of one size: the amount, whose it is, and the day they last looked. */
export function said(id, a, b) {
  const [x, y] = SAME[id] ?? [], out = [];
  if (x) { const f = json(join(a, "data", `${x[0]}.json`)), t = f?.plans?.find((p) => p.plan === x[1]), n = price(t?.priceMonthlyUSD); if (n !== undefined) out.push({ amount: n, source: A, ...(date(f.verifiedOn) ? { checked: date(f.verifiedOn) } : {}) }); }
  if (y) { const t = json(join(b, "data/providers", `${y[0]}.json`))?.plans?.find((p) => p.plan_name === y[1]), n = price(t?.monthly_fee_micro_usd / 1e6); if (n !== undefined) out.push({ amount: n, source: B, ...(date(t.verification?.last_verified_at) ? { checked: date(t.verification.last_verified_at) } : {}) }); }
  return out;
}
/** Puts them into the plans given. Gives back how many were taken, and what a reader should look at. */
export function take(plans, a, b, day) {
  const notes = []; let taken = 0;
  for (const p of plans) for (const t of p.tiers) {
    if (!SAME[t.id]) continue; const l = said(t.id, a, b).sort((x, y) => (y.checked ?? "").localeCompare(x.checked ?? "")), name = `${p.company} ${p.name} ${t.name}`.trim(), was = t.price.amount;
    if (!l.length) { notes.push(`${name}: neither project gives its price any more. Left at $${was}.`); continue; }
    if (new Set(l.map((x) => x.amount)).size > 1) { notes.push(`${name}: they differ, ${l.map((x) => `$${x.amount} at ${x.source}`).join(" and ")}. Left at $${was}.`); continue; }
    if (was && (l[0].amount > was * 2 || l[0].amount < was / 2)) { notes.push(`${name}: from $${was} to $${l[0].amount} is a big step, so it waits for a reader (${l[0].source}).`); continue; }
    if (was !== l[0].amount) notes.push(`${name}: was $${was}, now $${l[0].amount}, taken from ${l[0].source}.`);
    t.price.amount = l[0].amount; t.price.secondhand = { source: l[0].source, read: day, ...(l[0].checked ? { checked: l[0].checked } : {}) }; taken++;
  }
  return { taken, notes };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const words = process.argv.slice(2), at = words.indexOf("--notes"), to = at < 0 ? undefined : words.splice(at, 2)[1], weekly = words.includes("--weekly"), [a, b, day] = words.filter((w) => w !== "--weekly");
  if (!a || !b || !/^\d{4}-\d\d-\d\d$/.test(day ?? "") || !existsSync(a) || !existsSync(b)) { console.error("Use: node tools/plan-prices.mjs <coding-plans> <ai-subscription-catalog> <YYYY-MM-DD> [--weekly] [--notes file]"); process.exit(2); }
  const dir = new URL("../data/plans/", import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith(".json")), plans = files.map((f) => json(new URL(f, dir))), last = plans.flatMap((p) => p.tiers).filter((t) => SAME[t.id]).map((t) => t.price.secondhand?.read ?? "").sort().at(-1);
  if (weekly && last && Date.parse(day) - Date.parse(last) < 7 * 864e5) { console.log(`Taken on ${last}. Next after a week.`); process.exit(0); }
  const x = take(plans, a, b, day); if (x.taken < Object.keys(SAME).length / 2) { console.error(`Only ${x.taken} prices were found, which is too few to be right. Nothing was changed.`); process.exit(1); }
  plans.forEach((p, i) => writeFileSync(new URL(files[i], dir), `${JSON.stringify(p, null, 2)}\n`)); if (to && x.notes.length) writeFileSync(to, `\n## Plan prices, from open projects\n${x.notes.map((n) => `- ${n}`).join("\n")}\n`);
  console.log(`${x.taken} plan prices taken.${x.notes.map((n) => `\n- ${n}`).join("")}`);
}
