export interface ParsedYouTubeUrl {
  isValid: boolean;
  videoId: string | null;
  playlistId: string | null;
  embedUrl: string | null;
  thumbnailUrl: string | null;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_REGEX = /^[A-Za-z0-9_-]{10,64}$/;

/**
 * Safely parses official youtube.com or youtu.be URLs and extracts validated video/playlist IDs.
 * Rejects non-YouTube domains and malformed IDs so embeds strictly use official youtube-nocookie.com.
 */
export function parseYouTubeUrl(rawUrl: string): ParsedYouTubeUrl {
  const empty: ParsedYouTubeUrl = {
    isValid: false,
    videoId: null,
    playlistId: null,
    embedUrl: null,
    thumbnailUrl: null,
  };

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return empty;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return empty;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    const candidate = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    if (YOUTUBE_ID_REGEX.test(candidate)) {
      videoId = candidate;
    }
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const queryV = parsed.searchParams.get('v') ?? '';
    if (YOUTUBE_ID_REGEX.test(queryV)) {
      videoId = queryV;
    } else {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if ((segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') && segments[1]) {
        if (YOUTUBE_ID_REGEX.test(segments[1])) {
          videoId = segments[1];
        }
      }
    }
  } else {
    return empty;
  }

  if (!videoId) {
    return empty;
  }

  const rawList = parsed.searchParams.get('list') ?? '';
  const playlistId = PLAYLIST_ID_REGEX.test(rawList) ? rawList : null;

  const embedUrl = playlistId
    ? `https://www.youtube-nocookie.com/embed/${videoId}?list=${encodeURIComponent(playlistId)}`
    : `https://www.youtube-nocookie.com/embed/${videoId}`;

  return {
    isValid: true,
    videoId,
    playlistId,
    embedUrl,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}
