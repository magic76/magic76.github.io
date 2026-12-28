import { useCallback, useEffect, useRef, useState } from "react";

export function useDuckFocus(playing: boolean, showInteraction: boolean) {
  const rootRef = useRef<HTMLElement>(null);
  const request = useRef<Promise<void> | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [activity, setActivity] = useState(0);
  const autoHide = fullscreen && playing && !showInteraction;
  const controlsVisible = !autoHide || visible;

  const wakeControls = useCallback(() => {
    setVisible(true);
    setActivity(n => n + 1);
  }, []);

  const toggleControls = useCallback(() => {
    if (autoHide) setVisible(v => !v);
  }, [autoHide]);

  useEffect(() => {
    setVisible(true);
  }, [autoHide]);

  useEffect(() => {
    if (!autoHide || !visible) return;
    const timeout = window.setTimeout(() => setVisible(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [autoHide, visible, activity]);

  const toggleFullscreen = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    if (fullscreen) {
      setFullscreen(false);
      return;
    }
    setFullscreen(true);
    wakeControls();
    // The CSS layout also works on phones that reject element fullscreen.
    if (document.fullscreenEnabled && root.requestFullscreen) {
      try {
        request.current = root.requestFullscreen().catch(() => undefined);
      } catch {
        // Older webviews can throw synchronously.
      }
    }
  }, [fullscreen, wakeControls]);

  useEffect(() => {
    const root = rootRef.current;
    if (!fullscreen || !root) return;

    const body = document.body.style;
    const page = document.documentElement.style;
    const oldBody = body.overflow;
    const oldPage = page.overflow;
    body.overflow = page.overflow = "hidden";

    const marker = "duck-focus-" + Date.now();
    const ownsEntry = () => history.state?.duckFocus === marker;
    // Native fullscreen consumes Back itself. The CSS fallback needs a same-URL entry.
    let native = document.fullscreenElement === root;
    const enterFallback = () => {
      if (!native && !ownsEntry()) {
        try {
          history.pushState({ ...history.state, duckFocus: marker }, "", location.href);
        } catch {
          // Embedded views may disallow pushState. The close button still works.
        }
      }
    };
    const onChange = () => {
      if (document.fullscreenElement === root) native = true;
      else if (native) setFullscreen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    const onBack = () => setFullscreen(false);
    let active = true;
    const pending = request.current;
    void Promise.resolve(pending).then(() => {
      if (!active) {
        if (request.current === null && document.fullscreenElement === root) {
          void document.exitFullscreen().catch(() => undefined);
        }
        return;
      }
      if (document.fullscreenElement === root) native = true;
      else enterFallback();
    });
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onBack);
    return () => {
      active = false;
      request.current = null;
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onBack);
      body.overflow = oldBody;
      page.overflow = oldPage;
      if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => undefined);
      if (ownsEntry()) history.back();
    };
  }, [fullscreen]);

  return { rootRef, fullscreen, toggleFullscreen, controlsVisible, wakeControls, toggleControls };
}
