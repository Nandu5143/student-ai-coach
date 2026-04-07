"use client";

import { useCallback, useEffect, useState } from "react";

type Payload = {
  nextTopics: {
    title: string;
    difficulty: string;
    rationale: string;
    reason?: string;
    relatedVideo?: {
      title: string;
      url: string;
      thumbnailUrl: string;
      channelTitle: string;
    } | null;
  }[];
  suggestions: string[];
  videos: {
    topic: string;
    items: {
      id: string;
      title: string;
      url: string;
      thumbnailUrl: string;
      channelTitle: string;
    }[];
  }[];
  profileSummary?: {
    goal: string | null;
    studyHours: string | null;
    revisionFrequency: string | null;
    learningPreference: string | null;
    consistencyLevel: string | null;
    careerGoal: string | null;
    struggleAreas: string[];
    learningSubjects: string[];
    weakTopics: string[];
  };
  narrative: string | null;
  skillLevel: string;
  learningStyle: string;
  cached?: boolean;
};

export default function RecommendationsClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/recommendations${refresh ? "?refresh=1" : ""}`,
        { credentials: "include" },
      );
      const json = await res.json();
      if (res.status === 401) {
        setError("Please log in.");
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setError(json?.error || "Failed to load.");
        setLoading(false);
        return;
      }
      setData(json);
    } catch {
      setError("Network error.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
  }, [load]);

  if (loading && !data) {
    return <p className="text-sm text-zinc-500">Loading recommendations…</p>;
  }

  if (error) {
    return <p className="text-sm text-rose-600">{error}</p>;
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">
          Skill: <span className="font-medium text-zinc-800 dark:text-zinc-200">{data.skillLevel}</span>
          {" · "}
          Style:{" "}
          <span className="font-medium text-zinc-800 dark:text-zinc-200">{data.learningStyle}</span>
          {data.cached ? " · cached snapshot" : ""}
        </p>
        <button
          type="button"
          onClick={() => void load(true)}
          className="rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-medium dark:border-zinc-600"
        >
          Refresh (rebuild)
        </button>
      </div>

      {data.narrative && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-100">
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
            AI narrative
          </div>
          <p className="mt-2 whitespace-pre-wrap">{data.narrative}</p>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Next topics</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {data.nextTopics.map((t) => (
            <div
              key={t.title}
              className="rounded-2xl border border-zinc-200 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{t.title}</p>
                <span className="text-xs text-zinc-500">{t.difficulty}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {t.reason ?? t.rationale}
              </p>

              {t.relatedVideo ? (
                <a
                  href={t.relatedVideo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group mt-3 flex gap-3 rounded-xl border border-zinc-200 bg-white/70 p-2 transition hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  {t.relatedVideo.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.relatedVideo.thumbnailUrl}
                      alt=""
                      className="h-14 w-24 shrink-0 rounded-lg object-cover opacity-90 transition group-hover:opacity-100"
                    />
                  ) : (
                    <div className="h-14 w-24 shrink-0 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-indigo-700 line-clamp-2 dark:text-indigo-300">
                      {t.relatedVideo.title}
                    </p>
                    <p className="mt-1 text-[10px] text-zinc-500">{t.relatedVideo.channelTitle}</p>
                  </div>
                </a>
              ) : (
                <p className="mt-3 text-[11px] text-zinc-500">
                  Video unavailable. Add{" "}
                  <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">YOUTUBE_API_KEY</code>{" "}
                  to enable YouTube picks.
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Study habits</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
          {data.suggestions.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>

      {data.videos?.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">More videos</h2>
          <div className="mt-3 space-y-4">
            {data.videos.map((block) => (
              <div key={block.topic}>
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {block.topic}
                </p>
                {block.items.length === 0 ? (
                  <p className="mt-1 text-xs text-zinc-500">
                    No videos returned. Set{" "}
                    <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">YOUTUBE_API_KEY</code>{" "}
                    to enable search.
                  </p>
                ) : (
                  <div className="mt-2 grid gap-3 sm:grid-cols-3">
                    {block.items.slice(0, 3).map((v) => (
                      <a
                        key={v.id}
                        href={v.url}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white/70 transition hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-950/50"
                      >
                        {v.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={v.thumbnailUrl}
                            alt=""
                            className="aspect-video w-full object-cover opacity-90 transition group-hover:opacity-100"
                          />
                        ) : (
                          <div className="aspect-video w-full bg-zinc-200 dark:bg-zinc-800" />
                        )}
                        <div className="p-2">
                          <p className="text-xs font-medium text-zinc-900 line-clamp-2 dark:text-zinc-100">
                            {v.title}
                          </p>
                          <p className="mt-1 text-[10px] text-zinc-500">{v.channelTitle}</p>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {(!data.videos || data.videos.every((v) => v.items.length === 0)) && (
        <p className="text-xs text-zinc-500">
          Add <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">YOUTUBE_API_KEY</code> to
          surface real video results from the Data API.
        </p>
      )}
    </div>
  );
}
