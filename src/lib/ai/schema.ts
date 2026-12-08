/**
 * A small JSON-schema checker for model output. Pure. A model's reply is untrusted input like any other: it is parsed, then checked
 * against the shape the workflow asked for, and anything that does not fit is rejected, never "repaired" silently.
 * Supports: type (object|array|string|number|integer|boolean|null), properties, required, additionalProperties (default false),
 * items, enum, minLength, maxLength, minItems, maxItems, minimum, maximum.
 */
export type Schema = {
  type: "object" | "array" | "string" | "number" | "integer" | "boolean" | "null";
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Schema;
  enum?: (string | number | boolean | null)[];
  minLength?: number; maxLength?: number;
  minItems?: number; maxItems?: number;
  minimum?: number; maximum?: number;
};

const kind = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);

export function validate(schema: Schema, value: unknown, path = "$"): string[] {
  const errs: string[] = [];
  const k = kind(value);
  const okType = schema.type === k || (schema.type === "number" && k === "integer");
  if (!okType) return [`${path}: expected ${schema.type}, got ${k}`];
  if (schema.enum && !schema.enum.includes(value as never)) errs.push(`${path}: not one of the allowed values`);
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) errs.push(`${path}: too short`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errs.push(`${path}: too long`);
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errs.push(`${path}: below minimum`);
    if (schema.maximum !== undefined && value > schema.maximum) errs.push(`${path}: above maximum`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errs.push(`${path}: too few items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errs.push(`${path}: too many items`);
    if (schema.items) value.forEach((v, i) => errs.push(...validate(schema.items as Schema, v, `${path}[${i}]`)));
  }
  if (schema.type === "object" && value && typeof value === "object" && !Array.isArray(value)) {
    const o = value as Record<string, unknown>;
    for (const r of schema.required ?? []) if (!(r in o)) errs.push(`${path}.${r}: missing`);
    for (const [key, v] of Object.entries(o)) {
      const sub = schema.properties?.[key];
      if (sub) errs.push(...validate(sub, v, `${path}.${key}`));
      else if (schema.additionalProperties !== true) errs.push(`${path}.${key}: not expected`);
    }
  }
  return errs;
}

/** Extracts one JSON value from a model reply (tolerating a code fence or leading prose), or null. */
export function parseJsonReply(text: string): unknown | null {
  const t = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  const body = fenced ? fenced[1] : t;
  try { return JSON.parse(body); } catch { /* fall through to the outermost braces */ }
  const a = body.indexOf("{"), z = body.lastIndexOf("}");
  if (a >= 0 && z > a) { try { return JSON.parse(body.slice(a, z + 1)); } catch { return null; } }
  return null;
}
