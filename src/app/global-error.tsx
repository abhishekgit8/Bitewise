"use client";

/**
 * Last-resort boundary: catches errors thrown by the root layout itself, so it
 * must render its own `<html>`/`<body>`. Keep it dependency-free.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "1.5rem",
          background: "#f4fdf8",
          color: "#0d2a20",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        <main
          style={{
            maxWidth: "28rem",
            width: "100%",
            border: "1px solid #d5ecdf",
            borderRadius: "1.5rem",
            background: "#ffffff",
            padding: "1.5rem",
            textAlign: "center",
            boxShadow: "0 16px 40px -22px rgba(6,40,28,0.24)",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>BiteWise needs a refresh</h1>
          <p style={{ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: 1.6, color: "#355a4c" }}>
            The app failed to start this screen. Your saved data is safe. Reload
            to continue.
          </p>
          {error.digest ? (
            <p style={{ marginTop: "0.75rem", fontSize: "0.6875rem", color: "#5f8072" }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.25rem",
              width: "100%",
              border: 0,
              borderRadius: "0.75rem",
              background: "#047857",
              color: "#ffffff",
              padding: "0.6rem 1rem",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload the app
          </button>
        </main>
      </body>
    </html>
  );
}
