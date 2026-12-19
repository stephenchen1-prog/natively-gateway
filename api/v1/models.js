import { proxy, preflight } from '../../lib/proxy.js';

export function GET(request) {
  return proxy(request, 'models');
}

export function OPTIONS() {
  return preflight();
}
