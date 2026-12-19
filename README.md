# Natively gateway

An OpenAI-compatible relay for Natively's **Settings → AI Providers → LiteLLM proxy** field.

## How it runs

Default mode (no environment variables): the key the app sends is forwarded to
OpenRouter, and OpenRouter bills that key. The gateway stores nothing.

Server-key mode: set `UPSTREAM_API_KEY` to a provider key and `GATEWAY_KEY` to
any string you choose. Requests must then carry `GATEWAY_KEY`, and the app only
ever sees that string.

| Variable | Purpose | Default |
| :-- | :-- | :-- |
| `UPSTREAM_BASE_URL` | OpenAI-compatible upstream, including `/v1` | `https://openrouter.ai/api/v1` |
| `UPSTREAM_API_KEY` | Provider key kept on the server | unset (BYOK) |
| `GATEWAY_KEY` | Key the app must send, when the provider key is on the server | unset |

## Endpoints

- `GET /api/health` shows the mode and upstream host.
- `POST /api/v1/chat/completions` and the rest of `/api/v1/*` are forwarded to the upstream.
- `GET /api/model/info` returns model budgets in LiteLLM's shape.

## Use in Natively

Base URL: `https://natively-gateway.vercel.app/api/v1`
Key: your OpenRouter key (BYOK mode), or `GATEWAY_KEY` (server-key mode).
