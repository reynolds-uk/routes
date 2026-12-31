// The conversation an AI had to leave, read from the file that the program itself keeps on this machine: what the person said, what the AI said, what it ran and
// how that ended, what it changed, and its own list of what is left. Seven programs keep it in seven ways, and all of them come out the same here.
// It is ordinary code: no AI reads it, and nothing of it goes anywhere but to the AI that its owner lets carry on.

export interface Step { who: "person" | "ai" | "did"; text: string; at?: string; /** For what was done: the tool, the command or the file, and how it ended. */ tool?: string; command?: string; files?: string[]; ok?: boolean; out?: string }
export interface Task { text: string; state: "done" | "doing" | "left" }
export interface Story { steps: Step[]; /** What the program made of an earlier part, when it grew too long to keep whole. */ summary?: string; tasks: Task[] }

const words = (c: unknown): string => typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => typeof p === "string" ? p : p && typeof p === "object" && ["text", "input_text", "output_text"].includes((p as any).type) && typeof (p as any).text === "string" ? (p as any).text : "").filter(Boolean).join("\n") : c && typeof c === "object" && typeof (c as any).text === "string" ? (c as any).text : "";
/** What a program puts in the person's place without their having said it. */
const NOISE = /^<(?:command-|local-command|system-reminder|environment_context|user_instructions|permissions|turn_aborted|task-notification|user_info|rules>|user_rules)|^Caveat: The messages below|^# AGENTS\.md instructions|^\[Request interrupted/;
/** And what it says in the AI's place, when its company refused it. */
const REFUSED = /^\s*(?:(?:model |api )?request failed\W+retrying\b|operation interrupted: retrying|api error\b)/i;
/** Grok Build keeps what the person typed between two marks, with its own notes round it. */
const typed = (t: string) => /<user_query>\s*([\s\S]*?)\s*<\/user_query>/.exec(t)?.[1] ?? t;
const json = (v: unknown): any => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return undefined; } };
const EDITS = /^(?:edit|multiedit|write|notebookedit|apply_patch|patch|create|str_replace|str_replace_editor|search_replace|write_file|edit_file|create_file|update_file|delete_file|editfile|writefile)$/i;
/** Which files a tool was given to change. A patch names its own. */
function changed(tool: string, input: any, raw: string): string[] {
  const patch = typeof input === "string" ? input : typeof input?.input === "string" ? input.input : typeof input?.patch === "string" ? input.patch : typeof input?.patchText === "string" ? input.patchText : raw, named = [...patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map((m) => m[1]!.trim()); if (named.length) return named;
  if (!EDITS.test(tool) || !input || typeof input !== "object" || input.command === "view") return []; const f = input.file_path ?? input.filePath ?? input.path ?? input.notebook_path ?? input.target_file; return typeof f === "string" ? [f] : [];
}
/** How a command ended, from whichever sign the program keeps: a flag, a number, or its own line of words. */
function ended(out: string, flag: unknown): boolean | undefined { if (flag === true) return false; const n = /(?:Process exited with code|[Ee]xit code:?|exited with(?: code)?|"exit_code":)\s*(-?\d+)/.exec(out.slice(0, 600)) ?? /(?:Process exited with code|[Ee]xit code:?|exited with(?: code)?)\s*(-?\d+)/.exec(out.slice(-400)); return n ? n[1] === "0" : flag === false ? true : undefined; }

export function story(text: string): Story {
  const steps: Step[] = [], open = new Map<string, Step>(), made: Task[] = []; let list: Task[] = [], summary: string | undefined;
  const say = (role: unknown, t: string, at?: string) => { t = t.trim(); if (!t) return; if (role === "user") { t = typed(t).trim(); if (t && !NOISE.test(t) && !(steps.at(-1)?.who === "person" && steps.at(-1)!.text === t)) steps.push({ who: "person", text: t, ...(at ? { at } : {}) }); } else if (role === "assistant" && !REFUSED.test(t)) { const last = steps.at(-1); if (last?.who === "ai" && last.at === at && at) last.text += `\n${t}`; else steps.push({ who: "ai", text: t, ...(at ? { at } : {}) }); } };
  const state = (s: unknown): Task["state"] => /^(?:completed|done|cancelled|deleted)$/.test(String(s)) ? "done" : /^in_?progress$/.test(String(s)) ? "doing" : "left";
  const did = (id: unknown, tool: unknown, given: unknown, at?: string): Step => {
    const name = String(tool ?? "a tool").replace(/^functions\./, "").slice(0, 80), input = json(given), raw = typeof given === "string" ? given : "", cmd = input?.command ?? input?.cmd ?? input?.script, inside = /exec_command\(\{\s*cmd:\s*("(?:[^"\\]|\\.)*")/.exec(raw)?.[1];
    const command = Array.isArray(cmd) ? (/^(?:ba|z|da)?sh$/.test(String(cmd[0]).split("/").pop()!) && /^-l?c$/.test(String(cmd[1])) ? String(cmd[2]) : cmd.join(" ")) : typeof cmd === "string" && !EDITS.test(name) ? cmd : inside ? json(inside) : undefined, files = changed(name, input ?? given, raw);
    // Its own list of what is to be done, in whichever way it keeps one.
    const l = input?.todos ?? input?.plan ?? (Array.isArray(input?.tasks) && /todo|task/i.test(name) ? input.tasks : undefined); if (Array.isArray(l) && /todo|plan|task/i.test(name)) list = l.flatMap((t: any) => { const w = t?.content ?? t?.step ?? t?.title ?? t?.subject; return typeof w === "string" ? [{ text: w, state: state(t.status) }] : []; });
    if (/^TaskCreate$/.test(name) && typeof input?.subject === "string") made.push({ text: input.subject, state: "left" }); if (/^TaskUpdate$/.test(name)) { const t = made[Number(input?.taskId) - 1]; if (t && input.status) t.state = state(input.status); }
    const step: Step = { who: "did", tool: name, text: command ?? (files.length ? `${name} ${files.join(", ")}` : `${name} ${raw || JSON.stringify(given ?? "")}`).slice(0, 2000), ...(command ? { command } : {}), ...(files.length ? { files } : {}), ...(at ? { at } : {}) }; steps.push(step); if (typeof id === "string") open.set(id, step); return step; };
  const got = (id: unknown, out: string, flag?: unknown, code?: unknown) => { const s = typeof id === "string" ? open.get(id) : undefined; if (!s) return; s.out = out; const ok = typeof code === "number" ? code === 0 : ended(out, flag); if (ok !== undefined) s.ok = ok; };
  /** One message in the forms that Claude Code, OpenCode, Grok Build and Hermes keep. */
  const message = (role: unknown, m: any, at?: string) => {
    const parts = m?.parts ?? m?.content; if (!Array.isArray(parts)) { if (role === "tool") got(m?.tool_call_id ?? m?.toolCallId, words(parts)); else say(role, words(parts) || words(m?.text), at); }
    // Words that stand together are one thing said. Grok Build puts its own rules in one part and the person's words in the next.
    else { let run: string[] = []; const spoken = () => { if (run.length) say(role, run.join("\n"), at); run = []; }; for (const p of parts) { if (typeof p === "string") { run.push(p); continue; } if (!p || typeof p !== "object") continue; if (["text", "input_text", "output_text"].includes(p.type)) { if (!p.synthetic && typeof p.text === "string") run.push(p.text); continue; } spoken();
      if (p.type === "tool_use") did(p.id, p.name, p.input, at); else if (p.type === "tool_result") got(p.tool_use_id, words(p.content), p.is_error === true ? true : p.is_error === false ? false : undefined);
      else if (p.type === "tool" || p.type === "tool-call") { const s = p.state ?? p, id = String(p.callID ?? p.id ?? p.toolCallId ?? steps.length); did(id, p.tool ?? p.name ?? p.toolName, s.input ?? p.args, at); if (s.status === "completed" || s.status === "error") got(id, words(s.output ?? s.content ?? s.result) || words(s.error?.message ?? s.error), s.status === "error", s.metadata?.exit ?? s.metadata?.exitCode ?? s.structured?.exit); } } spoken(); }
    for (const c of Array.isArray(m?.tool_calls) ? m.tool_calls : []) did(c.id, c.function?.name ?? c.name, c.function?.arguments ?? c.arguments ?? c.input, at);
  };
  const stamp = (v: unknown): string | undefined => { const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : typeof v === "string" ? new Date(v) : undefined; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined; };
  const every = (l: any[]) => { for (const m of l) message(m?.info?.role ?? m?.role ?? m?.type, m, stamp(m?.info?.time?.created ?? m?.time?.created ?? m?.timestamp)); };
  const whole = json(text.trimStart().startsWith("{") ? text : ""); if (whole && Array.isArray(whole.messages)) every(whole.messages);
  else for (const l of text.split("\n")) { const e = json(l); if (!e || typeof e !== "object") continue; const at = stamp(e.timestamp), p = e.payload;
    if (Array.isArray(e.messages)) every(e.messages);
    else if (e.isCompactSummary) summary = words(e.message?.content) || summary;
    else if (e.type === "compacted" && typeof p?.message === "string") summary = p.message || summary;
    else if (e.type === "user" || e.type === "assistant") { if (!e.isMeta && !e.isSidechain && !e.isApiErrorMessage && !e.synthetic_reason) message(e.type, e.message ?? e, at); }
    else if (e.type === "did") { const id = `did${steps.length}`; did(id, e.tool, e.input, at); if (e.out !== undefined || e.ok !== undefined) got(id, String(e.out ?? ""), e.ok === undefined ? undefined : !e.ok); }
    else if (e.type === "tool_result" || e.type === "tool") got(e.tool_call_id ?? e.toolCallId ?? e.id, words(e.content ?? e.output), e.is_error === true ? true : undefined);
    else if ((e.type === "user.message" || e.type === "assistant.message") && !e.agentId) say(e.type.split(".")[0], words(e.data?.content), at);
    else if (e.type === "tool.execution_start" && !e.agentId) did(e.data?.toolCallId, e.data?.toolName, e.data?.arguments, at);
    else if (e.type === "tool.execution_complete") got(e.data?.toolCallId, words(e.data?.result?.content ?? e.data?.result) || words(e.data?.error?.message), e.data?.success === false ? true : undefined);
    else if (e.type === "response_item") { if (p?.type === "message") say(p.role, words(p.content), at); else if (p?.type === "function_call" || p?.type === "custom_tool_call") did(p.call_id, p.name, p.arguments ?? p.input, at); else if (p?.type === "local_shell_call") did(p.call_id, "shell", { command: p.action?.command }, at); else if (/_output$/.test(p?.type ?? "")) { const o = json(p.output); got(p.call_id, words(o?.output ?? o?.content ?? o ?? p.output) || String(p.output ?? ""), undefined, o?.metadata?.exit_code); } } }
  return { steps, ...(summary ? { summary } : {}), tasks: list.length ? list : made };
}

const flat = (s: string) => s.replace(/\x1b\[[\d;?]*[A-Za-z]/g, "").replace(/\s+/g, " ").trim();
const TESTS = /\b(?:test|tests|vitest|jest|pytest|tsc|lint|eslint|check|build|cargo|go (?:test|vet)|make|gradle|mvn|rspec|phpunit)\b/;
/** The last line that says how something ended, from the bottom of what it printed. */
const lastWords = (out: string) => { const l = out.replace(/\x1b\[[\d;?]*[A-Za-z]/g, "").split("\n").map((x) => x.trim()).filter(Boolean); return (l.findLast((x) => /\b(?:error|fail(?:ed|ure|s)?|passed|passing|not found|cannot|expected|assert)/i.test(x)) ?? l.at(-1) ?? "").slice(0, 240); };
const first = (t: string) => { const s = flat(t.split("\n").find((l) => l.trim()) ?? ""); return (/^.{20,220}?[.!?:](?=\s|$)/.exec(s)?.[0] ?? s).slice(0, 220); };

export interface Digest { /** Each file it changed, how often, and what it said just before the last time. */ files: { file: string; times: number; why?: string }[]; /** Commands, the newest last. One that was run often is told once, by its last end. */ ran: { command: string; ok?: boolean; times: number; end?: string }[]; /** What had failed, and hadn't been seen to work since. */ broken: { command: string; out: string }[]; /** What it asked the person and got no answer to. */ asked?: string; tasks: Task[]; summary?: string }
/** The part of a conversation that the next AI can't see from the files. */
const questions = (t: string) => t.split("\n").map(flat).filter((l) => /\?["')*]*$/.test(l)).slice(-3).join(" ").slice(-600);
export function digest(s: Story, cwd = ""): Digest {
  const files = new Map<string, { file: string; times: number; why?: string }>(), ran = new Map<string, { command: string; ok?: boolean; times: number; end?: string; out?: string }>(), short = (f: string) => cwd && f.startsWith(`${cwd}/`) ? f.slice(cwd.length + 1) : f; let said = "";
  for (const x of s.steps) { if (x.who === "person") said = ""; if (x.who === "ai") said = x.text; if (x.who !== "did") continue;
    for (const f of x.files ?? []) { const k = short(f), old = files.get(k); files.delete(k); if (!/^\.routes\//.test(k)) files.set(k, { file: k, times: (old?.times ?? 0) + 1, ...(said ? { why: first(said) } : old?.why ? { why: old.why } : {}) }); }
    if (x.command) { const k = flat(x.command), old = ran.get(k); ran.delete(k); ran.set(k, { command: k, times: (old?.times ?? 0) + 1, ...(x.ok === undefined ? {} : { ok: x.ok }), ...(x.out && (x.ok === false || TESTS.test(k)) ? { end: lastWords(x.out) } : {}), ...(x.ok === false && x.out ? { out: x.out } : {}) }); } }
  // Looking about is of no use to the next one. What changed something, checked something or failed is.
  const all = [...ran.values()], look = /^(?:cd [^&;]+ && )?(?:ls|cat|head|tail|sed -n|grep|rg|find|pwd|which|wc|git (?:status|diff|log|show|branch)|tree|echo)\b(?!.*>)/, worth = all.filter((r) => r.ok === false || TESTS.test(r.command) || !look.test(r.command)), last = s.steps.findLast((x) => x.who !== "did"), q = last?.who === "ai" ? questions(last.text) : "";
  return { files: [...files.values()], ran: worth.slice(-12).map(({ out: _o, ...r }) => r), broken: all.filter((r) => r.ok === false && r.out && !look.test(r.command)).slice(-3).map((r) => ({ command: r.command, out: r.out!.replace(/\x1b\[[\d;?]*[A-Za-z]/g, "").trim().slice(-1200) })), ...(q ? { asked: q.slice(0, 600) } : {}), tasks: s.tasks, ...(s.summary ? { summary: s.summary } : {}) };
}

export interface Found { who: Step["who"]; at?: string; say: string; score: number }
const STOP = new Set("a an and are as at be but by did do does for from had has have how i in into is it its me my not of on or our so that the their them then there they this to was we were what when where which who why will with you your about any tried try".split(" "));
const stem = (w: string) => w.length > 5 ? w.replace(/(?:ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w, parts = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}_]+(?:[.\-/][\p{L}\p{N}_]+)*/gu) ?? []).flatMap((w) => { const l = w.split(/[.\-/_]/).filter(Boolean); return l.length > 1 ? [w, ...l] : l; }).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
/** What a person's short answer was an answer to. "Yes, the second" says nothing without it. */
export function answered(s: Story): Map<string, string> {
  const out = new Map<string, string>(); let said = ""; for (const x of s.steps) { if (x.who === "ai") said = x.text; if (x.who !== "person") continue; const q = questions(said); if (x.text.length <= 400 && q) out.set(x.text, q); else if (x.text.length <= 60 && said) out.set(x.text, flat(said).slice(-300)); said = ""; } return out; }
/** Looks through what was said and done for some words. The best come first; what stood just before and after goes with each. */
export function search(s: Story, ask: string, most = 6): Found[] {
  const want = [...new Set(parts(ask))]; if (!want.length) return []; const docs = s.steps.map((x) => { const t = parts(`${x.text}\n${(x.out ?? "").slice(0, 20_000)}`), n = new Map<string, number>(); for (const w of t) n.set(w, (n.get(w) ?? 0) + 1); return { n, len: t.length }; }), avg = docs.reduce((a, d) => a + d.len, 0) / (docs.length || 1) || 1, idf = new Map(want.map((w) => { const k = docs.filter((d) => d.n.has(w)).length; return [w, Math.log(1 + (docs.length - k + 0.5) / (k + 0.5))]; }));
  const scored = docs.map((d, i) => ({ i, score: want.reduce((a, w) => { const f = d.n.get(w) ?? 0; return f ? a + idf.get(w)! * (f * 2.2) / (f + 1.2 * (0.4 + 0.6 * d.len / avg)) : a; }, 0) * (s.steps[i]!.who === "did" ? 0.8 : 1) * (want.length > 1 ? 0.5 + 0.5 * want.filter((w) => d.n.has(w)).length / want.length : 1) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || b.i - a.i), used = new Set<number>(), out: Found[] = [];
  /** The part of a long text where the words stand. */
  const near = (t: string, n: number) => { t = t.trim(); if (t.length <= n) return t; const low = t.toLowerCase(), at = want.map((w) => low.indexOf(w)).filter((k) => k >= 0), from = Math.max(0, (at.length ? Math.min(...at) : 0) - Math.floor(n / 4)); return `${from ? "… " : ""}${t.slice(from, from + n).trim()}${from + n < t.length ? " …" : ""}`; };
  for (const { i, score } of scored) { if (out.length >= most) break; if (used.has(i)) continue; const x = s.steps[i]!; used.add(i); out.push({ who: x.who, ...(x.at ? { at: x.at } : {}), score: Math.round(score * 100) / 100, say: x.who === "did" ? `${near(x.command ?? x.text, 600)}${x.ok === false ? "\n(it failed)" : x.ok ? "\n(it worked)" : ""}${x.out?.trim() ? `\n${near(x.out, 700)}` : ""}` : near(x.text, 1200) }); }
  return out;
}
