// The few words at the end of a line, the same in the terminal and on the site.
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const day = (d: string) => { const [y, m, n] = d.slice(0, 10).split("-").map(Number) as [number, number, number], th = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"; return `${n}${th} ${MONTH[m - 1]} ${y}`; };
const ABOUT: Record<string, string> = { own_software: "your own software", unattended: "unattended use", business: "business use", spending: "spending past the limit", model: "this model", tool: "this program" };
const list = (a: string[]) => [...new Set(a)].join(", ").replace(/, ([^,]*)$/, " and $1");
type Why = { about: string; why: string }; type Settle = { code: string; set?: string; known_to_be_wrong?: boolean };
export type State = "ready" | "if" | "stopped" | "maybe" | "no";
/** A route in an answer to check_use: how it stands, and why its line ends where it does. */
export function standing_(r: { status: string; to_confirm?: Settle[]; not_certain?: Why[] }): { state: State; label: string } {
  const wrong = (r.to_confirm ?? []).filter((c) => c.known_to_be_wrong), w = wrong[0], n = (r.to_confirm ?? []).length, why = r.not_certain?.[0]?.why ?? "", state: State = r.status === "ready" ? "ready" : r.status === "uncertain" ? "maybe" : w ? "stopped" : "if";
  const START: Record<string, string> = { ending: "Leaving: ", page_changed: "Page changed: ", not_said: "Silent on ", not_checked: "Not checked: ", old: "Due to be read again: ", conflict: "Sources disagree on ", secondhand: "Only second-hand on " };
  return { state, label: state === "ready" ? "Ready" : state === "stopped" ? w!.code.startsWith("allowance:") ? "Nothing left until it starts again" : w!.set ? `Set ${w!.set.replace(/ \(.*?\)/, "")}` : w!.code.startsWith("own:") ? "You don't pay for this" : "Not connected yet" : state === "if" ? `${n} thing${n > 1 ? "s" : ""} to settle` : (START[why] ?? "Not certain: ") + list((r.not_certain ?? []).map((u) => ABOUT[u.about] ?? u.about)) };
}
/** Why a route is ruled out. */
export function ruledOut(because: Why[]): string {
  const w = because[0]; return !w ? "Ruled out" : w.why === "used_up" ? "Nothing left until it starts again" : w.why === "not_owned" ? "You don't pay for this" : w.why === "ended" ? w.about === "model" ? "Has left this plan" : "This has ended" : w.why === "spends" ? "Goes on to spend more" : `Not for ${list(because.map((b) => ABOUT[b.about] ?? b.about))}`;
}
/** The questions a job must pass, in order: the model, the program, nobody there, a business, spending, then what is left to set up. A line runs as far as the first it doesn't pass. */
const STOP: Record<string, number> = { route: 0, model: 0, plan: 0, tool: 1, own_software: 1, unattended: 2, business: 3, spending: 4, allowance: 4 };
export const reach = (state: State, why: { about: string }[]) => state === "ready" ? 6 : state === "if" || state === "stopped" ? 5 : Math.min(...why.map((w) => STOP[w.about] ?? 0));
/** What a change was to. */
export const WHAT_CHANGED: Record<string, string> = { price: "The price", allowance: "How much you get", models: "The models", rules: "What is allowed", connect: "How to connect", spending: "What happens at the limit", offers: "An offer", dates: "The day it starts or stops", words: "The wording", added: "Added", removed: "Gone" };
/** What holds of every account paid by use. */
export const BY_USE = "Charged for each use, on top of your plans. It works in any program that takes its key. Routes never sees the key, and spends nothing until you set a limit.";
