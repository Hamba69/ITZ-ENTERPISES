'use client';
import { useState } from 'react';
export function PrivateSourcePreview({
  id,
  title,
  kind,
}: {
  id: string;
  title: string;
  kind: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <p className="source-preview-unavailable">
        Preview unavailable. Download the original below.
      </p>
    );
  if (kind === 'mp4')
    return (
      <video
        className="source-video"
        controls
        preload="none"
        src={`/api/source-materials/${id}/preview`}
        onError={() => setFailed(true)}
        aria-label={title}
      >
        Video of gate panels on a delivery vehicle. Audio has not been transcribed.
      </video>
    );
  if (kind !== 'jpeg') return null;
  return (
    <a
      className="source-preview"
      href={`/api/source-materials/${id}/preview`}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open private image: ${title}`}
    >
      <img
        src={`/api/source-materials/${id}/preview`}
        alt={title}
        loading="lazy"
        width={380}
        height={260}
        onError={() => setFailed(true)}
      />
      <span>Open image</span>
    </a>
  );
}
