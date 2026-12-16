"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils/cn";

const NAVIGATION_START_EVENT = "app:navigation-start";
const SAFETY_TIMEOUT_MS = 12000;

export interface NavigationClickCheckInput {
  href: string;
  currentHref: string;
  target?: string | null;
  download?: boolean;
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  defaultPrevented?: boolean;
}

export function shouldStartNavigationProgress(
  input: NavigationClickCheckInput,
): boolean {
  if (input.defaultPrevented) return false;
  if (typeof input.button === "number" && input.button !== 0) return false;
  if (input.metaKey || input.ctrlKey || input.shiftKey || input.altKey) {
    return false;
  }
  if (input.download) return false;
  if (input.target && input.target.toLowerCase() !== "_self") return false;

  const trimmed = input.href.trim();
  if (!trimmed || trimmed.startsWith("#")) return false;

  try {
    const currentUrl = new URL(input.currentHref);
    const targetUrl = new URL(trimmed, currentUrl);

    if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") {
      return false;
    }
    if (targetUrl.origin !== currentUrl.origin) return false;
    if (targetUrl.pathname.startsWith("/api/")) return false;

    if (
      targetUrl.pathname === currentUrl.pathname &&
      targetUrl.search === currentUrl.search
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export function startNavigationProgress(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NAVIGATION_START_EVENT));
  }
}

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname ?? ""}?${searchParams?.toString() ?? ""}`;

  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeRef = useRef(false);
  const prevRouteKeyRef = useRef(routeKey);
  const trickleTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setProgress(1);
    finishTimerRef.current = window.setTimeout(() => {
      setActive(false);
      setProgress(0);
    }, 180);
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    activeRef.current = true;
    setActive(true);
    setProgress(0.28);

    trickleTimerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 0.9) return prev;
        const step = prev < 0.6 ? 0.14 : 0.05;
        return Math.min(0.9, prev + step);
      });
    }, 250);

    safetyTimerRef.current = window.setTimeout(() => {
      finish();
    }, SAFETY_TIMEOUT_MS);
  }, [clearTimers, finish]);

  useEffect(() => {
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      const timer = window.setTimeout(finish, 0);
      return () => window.clearTimeout(timer);
    }
  }, [finish, routeKey]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const hrefAttr = anchor.getAttribute("href");
      if (!hrefAttr) return;

      const shouldStart = shouldStartNavigationProgress({
        href: hrefAttr,
        currentHref: window.location.href,
        target: anchor.getAttribute("target"),
        download: anchor.hasAttribute("download"),
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        defaultPrevented: event.defaultPrevented,
      });

      if (shouldStart) {
        start();
      }
    }

    function handleCustomStart() {
      start();
    }

    function handlePopState() {
      start();
    }

    document.addEventListener("click", handleClick);
    window.addEventListener(NAVIGATION_START_EVENT, handleCustomStart);
    window.addEventListener("popstate", handlePopState);

    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener(NAVIGATION_START_EVENT, handleCustomStart);
      window.removeEventListener("popstate", handlePopState);
      clearTimers();
    };
  }, [clearTimers, start]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden"
    >
      <div
        className={cn(
          "h-full w-full origin-left bg-primary transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none",
          active ? "opacity-100" : "opacity-0",
        )}
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
