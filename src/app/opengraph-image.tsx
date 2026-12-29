import { ImageResponse } from "next/og";

export const alt = "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#0A1628",
          color: "#FFFFFF",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: "#2563EB",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            TH
          </div>
          <span
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "#93C5FD",
            }}
          >
            THRONHOUNTO.BJ
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#FFFFFF",
            }}
          >
            THRON HOUNTO
          </div>
          <div
            style={{
              fontSize: 28,
              color: "#CBD5E1",
              maxWidth: 880,
              lineHeight: 1.35,
            }}
          >
            Communauté mondiale des Courants, Lignées et Temples Thron — Togoun thronton, Tognon, Nouyin thronton et Thronhi.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #1E293B",
            paddingTop: 24,
            fontSize: 20,
            color: "#94A3B8",
          }}
        >
          <span>Alafia • Gokawodja • Vé</span>
          <span style={{ color: "#60A5FA", fontWeight: 700 }}>Bénin & Diaspora</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
