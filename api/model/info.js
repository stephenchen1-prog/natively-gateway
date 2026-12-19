import { modelInfo, preflight } from '../../lib/proxy.js';

export function GET(request) {
  return modelInfo(request);
}

export function OPTIONS() {
  return preflight();
}
