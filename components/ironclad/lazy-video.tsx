"use client";

import { Bebas_Neue } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * LazyVideo — the Ironclad background-video system: a single <video> in an
 * absolutely-positioned, overflow-hidden container (which also clips any
 * blur/scale bleed), with a branded loading screen.
 *
 * - Loading screen: the video stays hidden until it can play without
 *   stalling. The gate is layered — fully buffered is the fast path, and
 *   the browser's `canplaythrough` guarantee is the fallback, because
 *   Chrome refuses to buffer large files to the end eagerly (custom.mov:
 *   ~30MB buffers to only ~16s of 29.6s), so a full-buffer-only gate would
 *   hang the loading screen forever on exactly the videos that need it.
 *   With the source already in the HTTP cache via prefetch, `canplaythrough`
 *   genuinely means no stalls. The placeholder covers the area until then,
 *   including on every source switch.
 * - Prefetch: sources passed via `preloads` are fetched into the HTTP
 *   cache one at a time once the first video is fully loaded — no hidden
 *   elements or decoders — so switching to one of them later skips the
 *   loading screen. Requires cacheable responses from the host (next dev
 *   serves public/ files no-store, so dev refetches; production hosts
 *   cache).
 * - Lazy: nothing is fetched until the container approaches the viewport.
 * - Visibility: the video plays only while the container overlaps the
 *   viewport and pauses the moment it doesn't.
 * - Switching: a plain `src` swap. Looping: the native `loop` attribute.
 *   The playback rate survives swaps because the ref sets
 *   `defaultPlaybackRate`; a resource load resets `playbackRate` to it.
 */

/** Distance beyond the viewport at which a video starts loading. */
const LOAD_MARGIN = "200px 0px";

/** Distance beyond the viewport at which a video may play. Zero, so a
 *  section that has snapped exactly out of view stops decoding even though
 *  its edge still touches the viewport. */
const PLAY_MARGIN = "0px 0px";

/** True when the element has the entire video buffered — the fast-path
 *  gate. Some browsers stop buffering large files before the end, so this
 *  alone cannot be the whole gate; see the `canplaythrough` fallback. */
function isFullyBuffered(el: HTMLVideoElement): boolean {
  if (!el.duration || !Number.isFinite(el.duration)) return false;
  const end = el.duration - 0.05;
  for (let i = 0; i < el.buffered.length; i++) {
    if (el.buffered.start(i) <= 0.05 && el.buffered.end(i) >= end) {
      return true;
    }
  }
  return false;
}

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

export function LazyVideo({
  src,
  playbackRate = 1,
  className,
  preloads,
}: {
  src: string;
  /** Playback rate for the video, set as both the element default (so
   *  resource loads keep it) and the current rate. */
  playbackRate?: number;
  /** Classes for the video: object-fit, blur, scale, and so on. */
  className?: string;
  /** Other sources to fetch into the HTTP cache after the first video is
   *  fully loaded, so switching to them skips the loading screen. */
  preloads?: readonly string[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const visibleRef = useRef(false);
  const prefetchedRef = useRef(new Set<string>());
  // Opens the fetch gate: the video carries no src until this is true.
  const [shouldLoad, setShouldLoad] = useState(false);
  // True once the current source is fully buffered; until then the loading
  // screen covers the video.
  const [ready, setReady] = useState(false);

  // A new source always starts behind the loading screen. Adjusting state
  // during render (React's documented pattern for prop-derived resets)
  // resets the gate on the same commit the new source arrives in.
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setReady(false);
  }

  // Play while the container is in view, pause when it isn't. Reads only
  // refs, so it is always current; a rejected play() (mid-load) is retried
  // by the canplay handler.
  const syncPlayback = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (visibleRef.current) {
      void el.play().catch(() => {
        // Play intent is kept; canplay re-runs this once data arrives.
      });
    } else {
      el.pause();
    }
  }, []);

  const checkReady = useCallback(() => {
    const el = videoRef.current;
    if (el && isFullyBuffered(el)) setReady(true);
  }, []);

  // Gate observer: open the fetch gate as the container approaches.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: LOAD_MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Playback observer: track actual viewport overlap for play/pause.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries.some((entry) => entry.isIntersecting);
        syncPlayback();
      },
      { rootMargin: PLAY_MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [syncPlayback]);

  // Re-sync after the source changes or the gate opens, and catch buffering
  // that completed before React attached the event handlers.
  useEffect(() => {
    syncPlayback();
    checkReady();
  }, [src, shouldLoad, syncPlayback, checkReady]);

  // Prefetch: once the current video is fully loaded, fetch the remaining
  // sources one at a time into the HTTP cache (no hidden elements or
  // decoders), skipping anything already fetched or now current.
  useEffect(() => {
    if (!ready || !preloads || preloads.length === 0) return;
    const controller = new AbortController();
    let cancelled = false;
    void (async () => {
      for (const preloadSrc of preloads) {
        if (cancelled) return;
        if (preloadSrc === src || prefetchedRef.current.has(preloadSrc)) {
          continue;
        }
        prefetchedRef.current.add(preloadSrc);
        try {
          const res = await fetch(preloadSrc, {
            signal: controller.signal,
          });
          // Consume the body so the response is stored in the HTTP cache.
          await res.arrayBuffer();
        } catch {
          // Aborted (unmount) or failed — the loop stops; nothing retries,
          // by design, to avoid fetch loops.
        }
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ready, preloads, src]);

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="absolute inset-0 overflow-hidden"
    >
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#141414]">
          <span className="h-1 w-10 animate-pulse bg-[#ff6a00]" />
          <span
            className={`${bebas.className} animate-pulse text-lg leading-none tracking-[0.3em] text-[#9ba3af]`}
          >
            Loading
          </span>
        </div>
      )}
      <video
        ref={(el) => {
          videoRef.current = el;
          if (el) {
            el.defaultPlaybackRate = playbackRate;
            el.playbackRate = playbackRate;
          }
        }}
        src={shouldLoad ? src : undefined}
        className={className}
        style={{ opacity: ready ? 1 : 0 }}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onCanPlayThrough={() => setReady(true)}
        onProgress={checkReady}
        onLoadedMetadata={checkReady}
      />
    </div>
  );
}
