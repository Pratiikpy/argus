/** Discord webhook delivery with a 5-second timeout (PRD Flow 2, step 12). */
export interface DeliveryResult {
  ok: boolean;
  status: number | null;
  error?: string;
}

export async function sendDiscord(
  webhookUrl: string,
  content: string,
  timeoutMs = 5000,
): Promise<DeliveryResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content }),
      signal: controller.signal,
    });
    // Discord returns 204 No Content on success.
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: null,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}
