"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  createRefresher,
  hasFormBeingFilled,
  LIVE_PATH,
  refreshesOn,
  retryDelayMs,
} from "@/lib/live";

/**
 * Keeps the page on the screen in step with lending, in edition 2.0.
 *
 * It listens to the stream of changes and, when told that something
 * changed, has the page read its data again. Nothing is asked on a timer:
 * a page is read again because something happened, and only then.
 *
 * Reading again is the router's `refresh`: the server components of the
 * current page are rendered again from fresh data, and what the browser
 * itself holds (what is typed, where the page is scrolled) stays. Even so,
 * only the lists and an application's page are read again, and not while
 * a form on the page may be being filled in.
 *
 * It renders nothing.
 */
export function LiveUpdates() {
  const router = useRouter();
  const pathname = usePathname();
  // The page the user is on, and the router, as they are when a change
  // arrives and not as they were when this mounted. One stream is opened
  // for as long as the console's frame is on the screen, whatever page is
  // in it.
  const now = useRef({ pathname, router });
  useEffect(() => {
    now.current = { pathname, router };
  }, [pathname, router]);

  useEffect(() => {
    const refresher = createRefresher(() => {
      if (refreshesOn(now.current.pathname) && !hasFormBeingFilled(document)) {
        now.current.router.refresh();
      }
    });
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    // True until a stream has ended or failed to open: the page was just
    // read, and nothing can have been missed yet.
    let listeningSinceTheStart = true;
    let stopped = false;

    const open = () => {
      const stream = new EventSource(LIVE_PATH);
      source = stream;
      stream.addEventListener("ready", () => {
        failures = 0;
        // Listening again after a gap: something may have changed in it.
        if (!listeningSinceTheStart) refresher.request();
      });
      stream.addEventListener("changed", () => refresher.request());
      stream.addEventListener("error", () => {
        listeningSinceTheStart = false;
        // After a stream that ended, the browser opens the next by itself.
        // It gives up only when one could not be opened at all; then this
        // tries again, one stream at a time, waiting longer each time.
        if (stopped || stream.readyState !== EventSource.CLOSED) return;
        stream.close();
        retry = setTimeout(open, retryDelayMs(failures));
        failures += 1;
      });
    };
    open();

    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      source?.close();
      refresher.cancel();
    };
  }, []);

  return null;
}
