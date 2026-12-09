"use client";

/**
 * Last-resort error page (9 Dec 2026): shown only when the root layout itself fails, which means the translation layer
 * failed too. It replaces the whole document, so it brings its own <html> and styles. The text is the English of
 * `public.errorPage` in messages/en.json, kept here because importing a messages file would ship 100+ KB of text to
 * every page; every other error goes to app/error.tsx, which is translated.
 */
import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-full flex-col bg-paper">
        <title>Something went wrong · Nivara</title>
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-16 md:px-8 md:py-28" data-testid="global-error">
          <div className="max-w-xl">
            <p className="eyebrow">Something went wrong</p>
            <h1 className="display mt-3 text-3xl text-ink md:text-[2.5rem] md:leading-[1.1]">This page could not load just now</h1>
            <p className="mt-4 text-lg text-ink-2">This is a problem on our side, not something you did. Please try again in a moment.</p>
            <p className="mt-6 border-t border-line pt-5 text-ink-2">
              If you need help now, call the NHAA helpline <a href="tel:14566">14566</a>. In an emergency, call{" "}
              <a href="tel:112" className="text-danger">
                112
              </a>
              .
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={() => retry()}>
                Try again
              </button>
              {/* A full reload on purpose: the app shell is what failed. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className="btn btn-secondary">
                Go to the home page
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
