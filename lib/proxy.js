// Shared pieces for the gateway routes. Default mode is BYOK: the key the app
// sends is forwarded to the upstream. Server mode: when UPSTREAM_API_KEY and
// GATEWAY_KEY are both set, the provider key stays on the server and the app
// sends GATEWAY_KEY instead.

const DEFAULT_UPSTREAM = 'https://openrouter.ai/api/v1';

export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, accept, http-referer, x-title',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });
}

export function preflight() {
  return new Response(null, { status: 204, headers: CORS });
}

function bearer(request) {
  return (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

export function config() {
  return {
    upstream: (process.env.UPSTREAM_BASE_URL || DEFAULT_UPSTREAM).replace(/\/+$/, ''),
    upstreamKey: (process.env.UPSTREAM_API_KEY || '').trim(),
    gatewayKey: (process.env.GATEWAY_KEY || '').trim(),
  };
}

// Returns the token to send upstream, or a Response when the caller is rejected.
function upstreamToken(request) {
  const { upstreamKey, gatewayKey } = config();
  const sent = bearer(request);
  if (gatewayKey && sent !== gatewayKey) {
    return json(401, { error: { message: 'Invalid gateway key', type: 'authentication_error' } });
  }
  return upstreamKey || (gatewayKey ? '' : sent);
}

export async function proxy(request, upstreamPath) {
  const token = upstreamToken(request);
  if (token instanceof Response) return token;
  const { upstream } = config();
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const accept = request.headers.get('accept');
  if (accept) headers.set('accept', accept);
  if (token) headers.set('authorization', `Bearer ${token}`);
  for (const name of ['http-referer', 'x-title']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  let response;
  try {
    response = await fetch(`${upstream}/${upstreamPath}`, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      duplex: hasBody ? 'half' : undefined,
    });
  } catch (error) {
    return json(502, { error: { message: `Upstream request failed: ${error.message}`, type: 'api_error' } });
  }
  return new Response(response.body, {
    status: response.status,
    headers: {
      ...CORS,
      'content-type': response.headers.get('content-type') || 'application/json',
    },
  });
}

// LiteLLM-style model info built from the upstream catalogue. The app reads
// it for context and output budgets and ignores failures.
export async function modelInfo(request) {
  const token = upstreamToken(request);
  if (token instanceof Response) return token;
  const { upstream } = config();
  let response;
  try {
    response = await fetch(`${upstream}/models`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  } catch {
    return json(502, { data: [] });
  }
  if (!response.ok) return json(response.status, { data: [] });
  const payload = await response.json().catch(() => ({}));
  const models = Array.isArray(payload.data) ? payload.data : [];
  return json(200, {
    data: models.map((model) => {
      const info = {};
      if (Number.isFinite(model.context_length)) info.max_input_tokens = model.context_length;
      const completion = model.top_provider && model.top_provider.max_completion_tokens;
      if (Number.isFinite(completion)) info.max_output_tokens = completion;
      return { model_name: model.id, litellm_params: { model: model.id }, model_info: info };
    }),
  });
}

export function health() {
  const { upstream, upstreamKey, gatewayKey } = config();
  return json(200, {
    ok: true,
    upstream,
    mode: gatewayKey ? 'gateway-key' : 'byok',
    upstreamKeyStored: Boolean(upstreamKey),
  });
}
