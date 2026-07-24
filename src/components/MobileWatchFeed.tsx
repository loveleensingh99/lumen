"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ChannelAvatar } from "@/components/ChannelAvatar";
import { VideoThumbnail } from "@/components/VideoThumbnail";
import { useFeedContext } from "@/components/FeedProvider";
import { WatchLoadMoreSkeleton } from "@/components/Skeleton";
import { VideoRotateControl } from "@/components/VideoRotateControl";
import { WatchPlayer } from "@/components/WatchPlayer";
import { Button } from "@/components/ui/button";
import { useDeviceOrientation } from "@/hooks/useDeviceOrientation";
import { useVerticalSwipe } from "@/hooks/useVerticalSwipe";
import { cn } from "@/lib/utils";
import type { Video } from "@/types";
import { formatPublishedDate } from "@/utils/date";

interface MobileWatchFeedProps {
  videos: Video[];
  initialVideoId: string;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void | Promise<void>;
}

export function MobileWatchFeed({
  videos,
  initialVideoId,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: MobileWatchFeedProps) {
  const router = useRouter();
  const { getChannelAvatar } = useFeedContext();
  const { isLandscape } = useDeviceOrientation();
  const containerRef = useRef<HTMLDivElement>(null);
  const playerAreaRef = useRef<HTMLDivElement>(null);
  const [activeVideoId, setActiveVideoId] = useState(initialVideoId);
  const loadMoreLockRef = useRef(false);
  const activeVideoIdRef = useRef(activeVideoId);
  const onLoadMoreRef = useRef(onLoadMore);
  const videosRef = useRef(videos);
  const hasMoreRef = useRef(hasMore);
  const hasScrolledToInitialRef = useRef(false);
  const [playerInteractive, setPlayerInteractive] = useState(false);
  const [revealControlsToken, setRevealControlsToken] = useState(0);
  const playerInteractiveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoIds = useMemo(() => videos.map((video) => video.id).join(","), [videos]);

  const enablePlayerInteraction = useCallback(() => {
    if (playerInteractiveTimeoutRef.current) {
      clearTimeout(playerInteractiveTimeoutRef.current);
    }

    setPlayerInteractive(true);
    setRevealControlsToken((token) => token + 1);
    playerInteractiveTimeoutRef.current = setTimeout(() => {
      setPlayerInteractive(false);
      playerInteractiveTimeoutRef.current = null;
    }, 5000);
  }, []);

  // Overlay only detects taps to unlock YouTube controls. Vertical swipes use the
  // same native scroll-snap path as the title area (touch-pan-y), not JS jumps.
  const swipe = useVerticalSwipe({
    onTap: enablePlayerInteraction,
  });

  useEffect(() => {
    return () => {
      if (playerInteractiveTimeoutRef.current) {
        clearTimeout(playerInteractiveTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    activeVideoIdRef.current = activeVideoId;
    onLoadMoreRef.current = onLoadMore;
    videosRef.current = videos;
    hasMoreRef.current = hasMore;
  });

  const activeIndex = videos.findIndex((video) => video.id === activeVideoId);
  const activeVideo = videos[activeIndex] ?? videos[0];

  useEffect(() => {
    if (hasScrolledToInitialRef.current) return;

    const container = containerRef.current;
    if (!container) return;

    const targetIndex = videos.findIndex((video) => video.id === initialVideoId);
    if (targetIndex < 0) return;

    const target = container.children[targetIndex] as HTMLElement | undefined;
    target?.scrollIntoView({ block: "start" });
    hasScrolledToInitialRef.current = true;
  }, [initialVideoId, videos]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.55)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible) return;

        const videoId = visible.target.getAttribute("data-video-id");
        if (!videoId || videoId === activeVideoIdRef.current) return;

        activeVideoIdRef.current = videoId;
        setActiveVideoId(videoId);
        window.history.replaceState(null, "", `/watch/${videoId}`);

        const currentVideos = videosRef.current;
        const index = currentVideos.findIndex((video) => video.id === videoId);

        if (
          hasMoreRef.current &&
          index >= currentVideos.length - 2 &&
          !loadMoreLockRef.current
        ) {
          loadMoreLockRef.current = true;
          void Promise.resolve(onLoadMoreRef.current?.()).finally(() => {
            loadMoreLockRef.current = false;
          });
        }
      },
      {
        root: container,
        threshold: [0.55, 0.75, 0.9],
      },
    );

    const slides = Array.from(container.querySelectorAll<HTMLElement>("[data-video-id]"));
    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [videoIds]);

  useEffect(() => {
    setPlayerInteractive(false);
    setRevealControlsToken((token) => token + 1);
    if (playerInteractiveTimeoutRef.current) {
      clearTimeout(playerInteractiveTimeoutRef.current);
      playerInteractiveTimeoutRef.current = null;
    }
  }, [activeVideoId]);

  if (!activeVideo) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full bg-black/40 text-white hover:bg-black/60 hover:text-white"
          onClick={() => router.push("/")}
          aria-label="Back to home"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {!isLandscape ? (
          <div className="rounded-full bg-black/40 px-3 py-1 text-xs text-white/90">
            {activeIndex + 1} / {videos.length}
            {hasMore ? "+" : ""}
          </div>
        ) : null}
      </div>

      <div
        ref={containerRef}
        className="h-dvh snap-y snap-mandatory overflow-y-auto overscroll-y-contain touch-pan-y [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {videos.map((video, index) => {
          const isActive = video.id === activeVideoId;

          return (
            <section
              key={video.id}
              data-video-id={video.id}
              className={cn(
                "flex h-dvh snap-start snap-always flex-col bg-black",
                isLandscape && "relative",
              )}
            >
              <div
                ref={isActive ? playerAreaRef : undefined}
                className={cn("relative min-h-0 flex-1", isLandscape && "h-dvh")}
              >
                {isActive ? (
                  <>
                    <WatchPlayer
                      videoId={video.id}
                      title={video.title}
                      autoplay
                      immersive
                      showRotateControl={false}
                      revealControlsToken={revealControlsToken}
                      fallbackDuration={video.durationSeconds ?? 0}
                      className="h-full"
                    />
                    <div
                      className={cn(
                        "absolute inset-0 z-10 touch-pan-y",
                        playerInteractive && "pointer-events-none",
                      )}
                      aria-hidden
                      onTouchStart={swipe.onTouchStart}
                      onTouchEnd={swipe.onTouchEnd}
                    />
                    {/* Above swipe overlay so it stays visible and tappable on mobile. */}
                    <VideoRotateControl
                      containerRef={playerAreaRef}
                      enabled
                      revealToken={revealControlsToken}
                      className="z-20 bottom-20"
                    />
                  </>
                ) : (
                  <div className="relative h-full w-full">
                    <VideoThumbnail
                      variant="short"
                      videoId={video.id}
                      thumbnailUrl={video.thumbnailUrl}
                      fill
                      sizes="100vw"
                      className="object-contain"
                      priority={Math.abs(index - activeIndex) <= 1}
                    />
                  </div>
                )}
              </div>

              {!isLandscape ? (
                <div className="shrink-0 bg-black px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
                  <div className="flex items-start gap-3">
                    <ChannelAvatar
                      channelName={video.channelName}
                      avatarUrl={video.channelId ? getChannelAvatar(video.channelId) : undefined}
                      size="md"
                      className="bg-zinc-700 text-white"
                    />
                    <div className="min-w-0 flex-1">
                      <h1 className="line-clamp-2 text-sm font-semibold text-white">{video.title}</h1>
                      <p className="mt-1 text-xs text-white/70">
                        {video.channelName} · {formatPublishedDate(video.publishedAt)}
                      </p>
                      <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-white/45">
                        Swipe up or down
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          );
        })}

        {isLoadingMore ? <WatchLoadMoreSkeleton /> : null}
      </div>
    </div>
  );
}
