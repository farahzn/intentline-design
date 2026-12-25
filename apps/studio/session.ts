import { z } from "zod";
import {
  exportReview,
  type Decision,
  type ReviewInput,
} from "@intentline/engine/review";

const note = z.string().max(500);
const record = z.object({
  index: z.number().int().nonnegative(),
  decision: z.discriminatedUnion("action", [
    z.strictObject({ action: z.literal("review"), note }),
    z.strictObject({ action: z.literal("exception"), note }),
    z.strictObject({
      action: z.literal("propose"),
      note,
      token: z.string().min(1),
    }),
  ]),
});
const envelope = z.object({
  version: z.literal(2),
  mode: z.literal("advisory-review"),
  records: z.array(record).min(1).max(1000),
});
export const maxReviewBytes = 8 * 1024 * 1024;

// Object key order can change during schema validation or JSON formatting.
// Keep array order significant because occurrence indices refer to that order.
function canonical(data: unknown) {
  return JSON.stringify(data, (_, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : value,
  );
}

export async function serialize(
  report: ReviewInput,
  decisions: Map<number, Decision>,
) {
  const review = exportReview(report, decisions);
  if (!crypto.subtle)
    throw Error("Use localhost or HTTPS for report matching.");
  const bytes = new TextEncoder().encode(canonical(report));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const reportId = Array.from(digest, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const json = canonical({ ...review, version: 2, reportId });
  if (new Blob([json]).size > maxReviewBytes)
    throw Error("Review exceeds 8 MiB.");
  return json;
}

export async function restore(report: ReviewInput, file: File) {
  if (file.size > maxReviewBytes) throw Error();
  const raw: unknown = JSON.parse(await file.text());
  const { records } = envelope.parse(raw);
  const next = new Map(records.map(({ index, decision }) => [index, decision]));
  // Only accept a complete round trip, including the original evidence and regenerated proposals.
  if (
    next.size !== records.length ||
    (await serialize(report, next)) !== canonical(raw)
  )
    throw Error();
  return next;
}
