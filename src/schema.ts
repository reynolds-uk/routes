// A small check of data against a JSON Schema: only the words our own schema uses. Unknown words are refused, not ignored.
// `lenient` lets fields we don't know pass: a registry may gain fields while an app keeps the same version of this library.
type Schema = Record<string, any>;
const KNOWN = new Set(["$schema", "$defs", "$ref", "title", "description", "type", "required", "additionalProperties", "properties", "items", "minItems", "enum", "const", "pattern", "maxLength", "anyOf"]);
const kind = (v: unknown) => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
export function check(value: unknown, schema: Schema, lenient = false, root: Schema = schema, at = "$"): string[] {
  for (const k of Object.keys(schema)) if (!KNOWN.has(k)) return [`${at}: the schema uses "${k}", which this check does not know`];
  if (schema.$ref) return check(value, root.$defs[schema.$ref.split("/").pop()!], lenient, root, at);
  if (schema.anyOf) {
    const tries: string[][] = schema.anyOf.map((s: Schema) => check(value, s, lenient, root, at));
    return tries.some((t) => !t.length) ? [] : tries.sort((a, b) => a.length - b.length)[0]!;
  }
  if ("const" in schema && value !== schema.const) return [`${at}: must be ${JSON.stringify(schema.const)}`];
  if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${JSON.stringify(value)} is not one of ${schema.enum.join(", ")}`];
  if (schema.type && ![schema.type].flat().includes(kind(value))) return [`${at}: must be ${[schema.type].flat().join(" or ")}`];
  const out: string[] = [];
  if (typeof value === "string" && schema.pattern && !new RegExp(schema.pattern).test(value)) out.push(`${at}: "${value}" has the wrong form`);
  if (typeof value === "string" && value.length > (schema.maxLength ?? Infinity)) out.push(`${at}: too long`);
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) out.push(`${at}: too few`);
    if (schema.items) value.forEach((v, i) => out.push(...check(v, schema.items, lenient, root, `${at}[${i}]`)));
  } else if (kind(value) === "object") {
    const o = value as Record<string, unknown>, props = schema.properties ?? {};
    for (const r of schema.required ?? []) if (!Object.hasOwn(o, r)) out.push(`${at}.${r}: missing`);
    for (const [k, v] of Object.entries(o)) {
      if (Object.hasOwn(props, k)) out.push(...check(v, props[k], lenient, root, `${at}.${k}`));
      else if (schema.additionalProperties === false) { if (!lenient) out.push(`${at}.${k}: not a known field`); }
      else if (typeof schema.additionalProperties === "object") out.push(...check(v, schema.additionalProperties, lenient, root, `${at}.${k}`));
    }
  }
  return out;
}
