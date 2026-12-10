// Which analytics tools are active in this build (server side, from content/site/tracking.json and
// the environment). A consent tool is active only when the owner has set its id.
import { getTracking } from './content';
import type { ConsentTool } from './consent';

export function activeConsentTools(): ConsentTool[] {
  return getTracking()
    .tools.filter((t) => t.requiresConsent && t.envVar && process.env[t.envVar])
    .map((t) => ({ id: t.id, name: t.name, purpose: t.purpose, trackingId: String(process.env[t.envVar!]) }));
}
