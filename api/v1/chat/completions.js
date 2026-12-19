import { proxy, preflight } from '../../../lib/proxy.js';

export function POST(request) {
  return proxy(request, 'chat/completions');
}

export function OPTIONS() {
  return preflight();
}
