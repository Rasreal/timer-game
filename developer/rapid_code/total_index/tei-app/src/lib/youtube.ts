/**
 * Ken's "How to use..." videos are YouTube Shorts (vertical, 9:16). The
 * player embeds them with YouTube's own iframe player; these helpers keep the
 * URL rules in one place so native and web build the same page.
 */

/** The site the embed says it is on. YouTube refuses embeds with no referrer (error 153). */
export const EMBED_ORIGIN = 'https://tei-app-blue.vercel.app';

/** Vertical Shorts: width / height. */
export const SHORTS_ASPECT = 9 / 16;

const ID = /^[A-Za-z0-9_-]{11}$/;

export function embedUrl(videoId: string): string {
  if (!ID.test(videoId)) throw new Error(`Not a YouTube video id: ${videoId}`);
  const params = new URLSearchParams({
    playsinline: '1',
    rel: '0',
    modestbranding: '1',
    origin: EMBED_ORIGIN,
  });
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

/** A full-page iframe, for the native WebView. */
export function embedHtml(videoId: string): string {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%}</style>
</head><body><iframe src="${embedUrl(videoId)}" title="YouTube video" referrerpolicy="strict-origin-when-cross-origin"
allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
}

/** Pages the player may load itself; anything else (e.g. tapping the YouTube logo) opens outside the app. */
export function isPlayerUrl(url: string): boolean {
  return (
    url === 'about:blank' ||
    url.startsWith(EMBED_ORIGIN) ||
    url.startsWith('https://www.youtube.com/embed/') ||
    url.startsWith('https://www.youtube-nocookie.com/embed/')
  );
}

/** Fits a 9:16 frame into the space available, capped so it never fills more than `maxHeight`. */
export function fitVertical(availableWidth: number, maxHeight: number): { width: number; height: number } {
  const height = Math.min(availableWidth / SHORTS_ASPECT, maxHeight);
  return { width: Math.round(height * SHORTS_ASPECT), height: Math.round(height) };
}
