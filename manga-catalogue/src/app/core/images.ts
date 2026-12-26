const IMAGE_PROXY_PATH = '/api/mangahook/image';

/**
 * MangaDex answers cross-site browser requests for covers with a bot challenge,
 * so covers go through the API's image proxy (cached on the CDN).
 * Chapter pages load directly from MangaDex@Home and do not pass through here.
 */
export function proxiedCover(url: string): string {
  return url && url.startsWith('https://uploads.mangadex.org/')
    ? `${IMAGE_PROXY_PATH}?url=${encodeURIComponent(url)}`
    : url;
}
