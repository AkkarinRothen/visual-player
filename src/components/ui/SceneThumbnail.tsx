import React, { useEffect, useRef, useState } from 'react';
import { getThumbnail, needsThumbnail, peekThumbnail } from '../../services/sceneThumbnails';

/** Drawn while the small version is being made, so the space never collapses */
const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

type SceneThumbnailProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string;
  fallbackSrc?: string;
};

const getInitialSource = (src: string | undefined) => {
  if (!src) return undefined;
  return needsThumbnail(src) ? peekThumbnail(src) : src;
};

/**
 * Light image for lists of scenes. Photos are reduced once and only when they are
 * about to be seen: forty full backgrounds would freeze a phone.
 */
export const SceneThumbnail: React.FC<SceneThumbnailProps> = ({ src, fallbackSrc, alt = '', onError, ...imageProps }) => {
  const imageRef = useRef<HTMLImageElement>(null);
  const [shown, setShown] = useState(() => ({ src, url: getInitialSource(src) }));
  const url = shown.src === src ? shown.url : getInitialSource(src);

  useEffect(() => {
    if (!needsThumbnail(src) || peekThumbnail(src)) return;
    let cancelled = false;
    const load = () => {
      void getThumbnail(src).then((thumbnailUrl) => {
        if (!cancelled) setShown({ src, url: thumbnailUrl });
      });
    };
    if (typeof IntersectionObserver === 'undefined' || !imageRef.current) {
      load();
      return () => { cancelled = true; };
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '200px' });
    observer.observe(imageRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [src]);

  return (
    <img
      {...imageProps}
      ref={imageRef}
      src={url || (src ? EMPTY_IMAGE : fallbackSrc || EMPTY_IMAGE)}
      alt={alt}
      decoding="async"
      onError={(event) => {
        if (fallbackSrc && event.currentTarget.src !== fallbackSrc) event.currentTarget.src = fallbackSrc;
        onError?.(event);
      }}
    />
  );
};
