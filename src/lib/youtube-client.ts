import type { SkillLevel } from "@prisma/client";

export type YoutubeVideo = {
  id: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  url: string;
};

const LOG = "[StudentAICoach:youtube]";

/**
 * Search YouTube Data API v3 and return up to `max` videos.
 * Requires YOUTUBE_API_KEY. Returns empty array if unset or on API error.
 */
export async function searchYoutubeVideos(input: {
  query: string;
  max?: number;
}): Promise<YoutubeVideo[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key?.trim()) {
    console.info(`${LOG} searchYoutubeVideos skipped (no YOUTUBE_API_KEY)`);
    return [];
  }

  const max = Math.min(input.max ?? 3, 10);
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: String(max),
    q: input.query,
    key,
  });

  const url = `https://www.googleapis.com/youtube/v3/search?${params.toString()}`;

  try {
    console.info(`${LOG} YouTube search request`, { query: input.query, max });
    const res = await fetch(url, { next: { revalidate: 600 } });
    if (!res.ok) {
      console.warn(`${LOG} YouTube HTTP ${res.status}`, await res.text().catch(() => ""));
      return [];
    }
    const data = (await res.json()) as {
      items?: {
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: { medium?: { url?: string } };
        };
      }[];
    };

    const out: YoutubeVideo[] = [];
    for (const item of data.items ?? []) {
      const id = item.id?.videoId;
      if (!id) continue;
      out.push({
        id,
        title: item.snippet?.title ?? "Video",
        channelTitle: item.snippet?.channelTitle ?? "",
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url ?? "",
        url: `https://www.youtube.com/watch?v=${id}`,
      });
    }
    console.info(`${LOG} YouTube search ok`, { count: out.length });
    return out;
  } catch (e) {
    console.error(`${LOG} YouTube search failed`, e);
    return [];
  }
}

/** Build a query string that biases results toward a skill tier. */
export function topicQueryForSkill(topic: string, tier: string): string {
  const t = topic.trim();
  if (tier === "BEGINNER") return `${t} tutorial for beginners explained simply`;
  if (tier === "ADVANCED") return `${t} advanced concepts worked examples`;
  return `${t} intermediate course`;
}

/** Search YouTube with a level-biased query (uses YOUTUBE_API_KEY). */
export async function getYouTubeVideos(
  topic: string,
  level: SkillLevel,
  max = 4,
): Promise<YoutubeVideo[]> {
  const query = topicQueryForSkill(topic, level);
  return searchYoutubeVideos({ query, max });
}
