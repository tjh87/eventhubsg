/** Worker-compatible equivalent of redirect: "error": never forward import credentials. */
export async function fetchImport(input: string | URL, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(input, { ...init, redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    throw new Error(`Import endpoint returned an unexpected redirect (HTTP ${response.status})`);
  }
  return response;
}