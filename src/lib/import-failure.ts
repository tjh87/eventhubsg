/** Only fixed explanations may cross the public status boundary; never echo provider text. */
export function importFailureReason(error: string | null | undefined): string {
  const reason = (error ?? "").toLowerCase();
  if (reason.includes("scrape_prompt_injection_detected")) return "Unsafe page content was blocked.";
  if (reason.includes("invalid redirect value")) return "Import could not start because of an incompatible request setting.";
  if (/timed? out|timeout|abort/.test(reason)) return "The import took too long and was stopped.";
  if (/429|rate.?limit|too many requests|too many pages/.test(reason)) return "The scraping service limited requests; this import could not finish.";
  if (/402|payment required|insufficient credits|credits exhausted/.test(reason)) return "The scraping service has insufficient credits for this import.";
  if (/401|unauthorized|invalid api key|credential_invalid|credential_expired/.test(reason)) return "The service rejected the import credentials.";
  if (/403|forbidden|access denied/.test(reason)) return "The source or service blocked access to this import.";
  if (/not configured|missing.*key/.test(reason)) return "The required import service is not configured.";
  if (/500|502|503|504|service unavailable/.test(reason)) return "The source or service was temporarily unavailable.";
  if (/fetch failed|network|connection reset|enotfound/.test(reason)) return "The import could not reach the source or service.";
  return "The import failed; no specific cause was available.";
}