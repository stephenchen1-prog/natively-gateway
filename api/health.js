import { health } from '../lib/proxy.js';

export function GET() {
  return health();
}
