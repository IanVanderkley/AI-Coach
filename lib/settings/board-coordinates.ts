"use client";

import { useEffect, useState } from "react";

// Retain the original Practice key so existing choices carry into Ranked.
const KEY = "ai-coach.practice-coordinates.v1";
const EVENT = "ai-coach:board-coordinates";

export function useBoardCoordinates(allowed = true) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    function sync() {
      try {
        setEnabled(window.localStorage.getItem(KEY) === "on");
      } catch {
        // Keep the current mounted choice if storage is blocked.
      }
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(EVENT, sync);
    };
  }, [allowed]);
  function update(value: boolean) {
    if (!allowed) return;
    setEnabled(value);
    try {
      window.localStorage.setItem(KEY, value ? "on" : "off");
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // The toggle still works for this mounted view.
    }
  }
  return { enabled: allowed && enabled, update };
}
