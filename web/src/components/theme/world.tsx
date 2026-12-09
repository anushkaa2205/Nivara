"use client";

/**
 * The site wrapper (9 Dec 2026; plan §9.9): the public site, the complaint journey and the complainant's account sit
 * inside one `site-look` element on the warm paper background. The Nivara look itself (petrol, marigold, warm paper,
 * Fraunces and IBM Plex) comes from the global tokens in globals.css, as on the staff side. Menus that open in a
 * portal (outside this element) read the class from this context so they keep the same surroundings.
 */
import { createContext, useContext } from "react";

const WorldContext = createContext<string>("");

/** The classes a portalled popup needs to match the page it opened from ("" outside the site wrapper). */
export function useWorldClass(): string {
  return useContext(WorldContext);
}

/** Wraps a public, journey or account layout. */
export function SiteTheme({ children }: { children: React.ReactNode }) {
  return (
    <WorldContext.Provider value="site-look">
      <div className="site-look flex min-h-full flex-1 flex-col bg-paper">{children}</div>
    </WorldContext.Provider>
  );
}
