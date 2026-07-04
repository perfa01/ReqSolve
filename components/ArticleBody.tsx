'use client';

/** ArticleBody — renders a KB article's Markdown content (plus its optional flow
 *  diagram and image attachments) identically wherever an article is shown. */
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { svgDataUri } from '@/lib/svg';

/**
 * Renders a knowledge-base article's content the same way everywhere it's shown
 * (the KB read view and a ticket's suggested article): Markdown body, then the
 * optional flow diagram and any kept images.
 *
 * react-markdown does NOT render raw HTML, so article content is safe to show.
 * The diagram is rendered as an <img> with a data: URI (not innerHTML), so even
 * a malformed/hostile SVG can never execute scripts.
 */
export function ArticleBody({
  content,
  diagramSvg,
  imageAttachmentIds,
}: {
  content: string;
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
}) {
  return (
    <div className="article-body">
      <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>

      {diagramSvg && (
        <div
          className="article-body__diagram"
          style={{ marginTop: 14, border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10, overflow: 'auto' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgDataUri(diagramSvg)} alt="" style={{ maxWidth: '100%' }} />
        </div>
      )}

      {imageAttachmentIds && imageAttachmentIds.length > 0 && (
        <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {imageAttachmentIds.map((id) => (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={id} href={`/api/attachments/${id}`} target="_blank" rel="noreferrer">
              <img
                src={`/api/attachments/${id}`}
                alt=""
                style={{ maxWidth: 220, maxHeight: 160, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
