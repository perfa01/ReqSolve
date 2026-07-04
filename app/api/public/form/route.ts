/**
 * Public web-form config endpoint (unauthenticated): tells the embeddable form
 * what fields/topics to render, only when the web form is enabled.
 */
import { json, error } from '@/lib/api';

// Reads live settings each request — must not be statically optimized.
export const dynamic = 'force-dynamic';

import { getSystemSettings } from '@/lib/settings/system';
import { listActiveHelpTopics } from '@/lib/helpTopics';
import { listActiveCustomFields } from '@/lib/customFields';

// Public, unauthenticated: returns the web-form config when it's enabled.
export async function GET() {
  const { webform } = await getSystemSettings();
  if (!webform.enabled) return error('The web form is not available.', 404);
  const [topics, fields] = await Promise.all([
    webform.showHelpTopic ? listActiveHelpTopics() : Promise.resolve([]),
    listActiveCustomFields(),
  ]);
  return json({
    title: webform.title,
    intro: webform.intro,
    confirmation: webform.confirmation,
    showHelpTopic: webform.showHelpTopic,
    topics: topics.map((t) => ({ id: t.id, name: t.name })),
    fields: fields.filter((f) => f.showOnForm).map((f) => ({ id: f.id, key: f.key, label: f.label, type: f.type, options: f.options, required: f.required })),
  });
}
