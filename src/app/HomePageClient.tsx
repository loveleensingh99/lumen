"use client";

import { useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";
import { FeedToolbar } from "@/components/FeedToolbar";
import { MetalRatesChip } from "@/components/MetalRatesChip";
import { VideoGrid } from "@/components/VideoGrid";
import { HomePageSkeleton } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { useFeedContext } from "@/components/FeedProvider";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { filterVideos } from "@/utils/video";
import { getChannelTags } from "@/utils/channels";
import type { FeedFilter } from "@/types";

export function HomePageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const channelParam = searchParams.get("channel");
  const tagParam = searchParams.get("tag");
  // Tracks an in-flight chip click so a stale ?tag= value cannot overwrite it.
  const navigatingToTagRef = useRef<string | null | undefined>(undefined);

  const {
    channels,
    videos,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    error,
    refresh,
    settings,
    settingsHydrated,
    filter,
    setFilter,
    selectedTag,
    selectTag,
    clearTagFilter,
    clearFeedFilters,
  } = useFeedContext();

  const tags = useMemo(() => getChannelTags(channels), [channels]);
  const pullToRefresh = usePullToRefresh({ onRefresh: refresh });

  useEffect(() => {
    if (channelParam) {
      router.replace(`/channel/${channelParam}`);
    }
  }, [channelParam, router]);

  useEffect(() => {
    if (channelParam) {
      return;
    }

    if (tagParam) {
      if (tags.length > 0 && !tags.includes(tagParam)) {
        navigatingToTagRef.current = undefined;
        clearTagFilter();
        router.replace("/");
        return;
      }

      // Ignore stale URL while a newer chip click is still navigating.
      if (
        navigatingToTagRef.current !== undefined &&
        navigatingToTagRef.current !== tagParam
      ) {
        return;
      }

      navigatingToTagRef.current = undefined;
      selectTag(tagParam);
      return;
    }

    if (navigatingToTagRef.current !== undefined) {
      // Clicked All (null) or a tag; wait until the URL finishes updating.
      if (navigatingToTagRef.current === null) {
        navigatingToTagRef.current = undefined;
      }
      return;
    }

    // Soft restore: persisted tag + bare `/` → put the tag back in the URL.
    if (selectedTag && (tags.length === 0 || tags.includes(selectedTag))) {
      router.replace(`/?tag=${encodeURIComponent(selectedTag)}`);
    }
  }, [
    channelParam,
    tagParam,
    tags,
    selectedTag,
    selectTag,
    clearTagFilter,
    router,
  ]);

  const filteredVideos = useMemo(() => {
    if (!settingsHydrated) return [];
    return filterVideos(videos, filter, settings);
  }, [videos, filter, settings, settingsHydrated]);

  const handleSelectTag = useCallback(
    (tag: string | null) => {
      const activeTag = selectedTag && tags.includes(selectedTag) ? selectedTag : null;
      navigatingToTagRef.current = tag;

      if (tag === null) {
        clearFeedFilters();
        router.push("/");
      } else {
        selectTag(tag);
        router.push(`/?tag=${encodeURIComponent(tag)}`);
      }

      // A different tag already refetches because the channel set changes.
      if (activeTag === tag) {
        void refresh();
      }
    },
    [clearFeedFilters, refresh, router, selectTag, selectedTag, tags],
  );

  const handleFilterChange = useCallback(
    (next: FeedFilter) => {
      setFilter(next);
      void refresh();
    },
    [refresh, setFilter],
  );

  if (!settingsHydrated) {
    return <HomePageSkeleton shortsOnly={filter === "shorts"} />;
  }

  return (
    <div onTouchStart={pullToRefresh.onTouchStart} onTouchEnd={pullToRefresh.onTouchEnd}>
      <Header
        title="Home"
        onRefresh={() => void refresh()}
        isRefreshing={isLoading}
      />

      <MetalRatesChip />

      <FeedToolbar
        tags={tags}
        selectedTag={selectedTag}
        onSelectTag={handleSelectTag}
        allActive={!selectedTag || !tags.includes(selectedTag)}
        filter={filter}
        onFilterChange={handleFilterChange}
      />

      <main className="flex-1">
        {error ? (
          <div className="px-4 py-8">
            <ErrorState
              title="Feed unavailable"
              description={error}
              onRetry={() => void refresh()}
              offline
            />
          </div>
        ) : (
          <VideoGrid
            videos={filteredVideos}
            isLoading={isLoading}
            isLoadingMore={isLoadingMore}
            hasMore={hasMore}
            onLoadMore={() => void loadMore()}
            feedFilter={filter}
            compactMode={settings.compactMode}
            thumbnailSize={settings.thumbnailSize}
          />
        )}
      </main>
    </div>
  );
}
