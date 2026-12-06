import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/**
 * An address no route matches at all (the site's own 404, with its header and search, shows
 * for anything under a site route: [lang]/not-found.tsx). Kept plain: no layout runs here.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-surface p-6 text-ink">
        <main className="max-w-md text-center">
          <p className="text-sm font-semibold tracking-[0.18em] text-text-muted uppercase">404</p>
          <h1 className="mt-3 font-display text-3xl">This page does not exist</h1>
          <p className="mt-3 text-text-muted">The address may be mistyped or the page has moved.</p>
          <a href="/" className="mt-6 inline-block font-semibold underline underline-offset-4">
            Go to the home page
          </a>
        </main>
      </body>
    </html>
  );
}
