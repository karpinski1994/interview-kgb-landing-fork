/**
 * Vimeo walkthrough embed URL builder.
 *
 * Reads the public embed URL from `NEXT_PUBLIC_VIMEO_WALKTHROUGH_EMBED_URL`,
 * preserves any privacy hash (`h=...`) and Vimeo parameters, and enforces
 * click-to-play audio parameters (`autoplay=1`, `muted=0`) when the
 * walkthrough modal is explicitly opened by a visitor.
 */

const ALLOWED_VIMEO_HOST = "player.vimeo.com";

export function buildVimeoPlaybackUrl(
  rawEmbedUrl: string | undefined
): string | null {
  if (typeof rawEmbedUrl !== "string") return null;
  const trimmed = rawEmbedUrl.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.hostname !== ALLOWED_VIMEO_HOST) return null;
  if (!/^\/video\/\d+\/?$/.test(url.pathname)) return null;

  // Autoplay with audio on explicit click; never force silent autoplay.
  url.searchParams.set("autoplay", "1");
  url.searchParams.set("muted", "0");

  return url.toString();
}

export const DEFAULT_FIELD_PROOF_VIMEO_EMBED_URL =
  "https://player.vimeo.com/video/1255676550?h=30916d58d5&autopause=0&player_id=0&app_id=58479";

export function getWalkthroughVimeoUrl(
  envValue: string | undefined = process.env
    .NEXT_PUBLIC_VIMEO_WALKTHROUGH_EMBED_URL
): string | null {
  return buildVimeoPlaybackUrl(envValue);
}

export function getFieldProofVimeoUrl(
  envValue: string | undefined = process.env
    .NEXT_PUBLIC_VIMEO_OPINIONS_EMBED_URL || DEFAULT_FIELD_PROOF_VIMEO_EMBED_URL
): string | null {
  return buildVimeoPlaybackUrl(envValue);
}
