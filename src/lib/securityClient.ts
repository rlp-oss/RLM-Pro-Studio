/**
 * Client-side Zero-Trust JIT Ephemeral Capability Fetcher
 * Requests short-lived scoped tokens before invoking privileged/destructive or egress routes.
 */

export async function fetchWithJitToken(
  url: string,
  zone: 'vault-destructive' | 'system-admin' | 'egress-proxy' | 'omega-control-plane',
  action: string,
  init: RequestInit = {}
): Promise<Response> {
  let jitToken = '';
  try {
    const tokenRes = await fetch('/api/security/jit-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zone, action }),
    });
    if (tokenRes.ok) {
      const data = await tokenRes.json();
      if (data?.token) {
        jitToken = String(data.token);
      }
    }
  } catch {
    // Let downstream request surface standard error if JIT service unavailable
  }

  const headers = new Headers(init.headers || {});
  if (jitToken) {
    headers.set('X-RLM-JIT-Token', jitToken);
  }

  return fetch(url, {
    ...init,
    headers,
  });
}
