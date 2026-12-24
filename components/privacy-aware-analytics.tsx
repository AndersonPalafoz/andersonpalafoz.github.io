"use client";

import { useSyncExternalStore } from "react";

import { Analytics } from "@vercel/analytics/next";
import { isPrivateAnalyticsPath } from "@/lib/analytics-privacy";

export function PrivacyAwareAnalytics() {
  // Respeita Do Not Track / Global Privacy Control: com o sinal ligado,
  // nada é medido (o script nem monta).
  const optedOut = useSyncExternalStore(
    () => () => undefined,
    () => navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true,
    () => false,
  );
  if (optedOut) return null;
  return (
    <Analytics
      beforeSend={(event) => {
        const eventUrl = new URL(event.url, window.location.origin);
        if (isPrivateAnalyticsPath(eventUrl.pathname)) return null;
        eventUrl.search = "";
        eventUrl.hash = "";
        return { ...event, url: eventUrl.toString() };
      }}
    />
  );
}
