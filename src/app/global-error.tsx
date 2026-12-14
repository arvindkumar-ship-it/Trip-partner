'use client';

/**
 * Last line of defence: if even the page frame fails, show a plain, calm
 * message with its own styles instead of a blank or browser error screen.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f7f5f1', color: '#1d2622', fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}>
        <main style={{ maxWidth: 460, margin: 24, padding: '36px 28px', textAlign: 'center', background: '#fff', border: '1px solid #e4dfd5', borderRadius: 10 }}>
          <h1 style={{ margin: 0, fontFamily: 'Georgia, serif', fontWeight: 500, fontSize: 28 }}>We will be right back</h1>
          <p style={{ margin: '12px 0 24px', color: '#47524c', lineHeight: 1.6 }}>
            The website could not load just now. This is usually over within a minute. Please try again shortly.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ minHeight: 46, padding: '0 22px', border: 0, borderRadius: 6, background: '#1f4a40', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
