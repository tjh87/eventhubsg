// Keep the same fixed descriptions in private run records and public status.
const reasons: [RegExp, string][] = [
  [/scrape_prompt_injection_detected/, "Unsafe page content was blocked."],
  [/invalid redirect value/, "Import could not start because of an incompatible request setting."],
  [/timed? out|timeout|abort/, "The import took too long and was stopped."],
  [
    /429|rate.?limit|too many requests|too many pages/,
    "The scraping service limited requests; this import could not finish.",
  ],
  [
    /402|payment required|insufficient credits|credits exhausted/,
    "The scraping service has insufficient credits for this import.",
  ],
  [
    /401|unauthorized|invalid api key|credential_invalid|credential_expired/,
    "The service rejected the import credentials.",
  ],
  [/403|forbidden|access denied/, "The source or service blocked access to this import."],
  [/not configured|missing.*key/, "The required import service is not configured."],
  [/500|502|503|504|service unavailable/, "The source or service was temporarily unavailable."],
  [
    /fetch failed|network|connection reset|enotfound/,
    "The import could not reach the source or service.",
  ],
];

export function importFailureReason(error: string | null | undefined): string {
  const text = (error ?? "").toLowerCase();
  for (const [pattern, description] of reasons) {
    if (error === description || pattern.test(text)) return description;
  }
  return "The import failed; no specific cause was available.";
}
