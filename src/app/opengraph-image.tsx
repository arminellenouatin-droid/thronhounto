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
          padding: "56px 68px",
          background: "linear-gradient(135deg, #090A0F 0%, #0A1628 55%, #1E3A8A 100%)",
          color: "#FFFFFF",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                background: "#2563EB",
                border: "2px solid #93C5FD",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 800,
                color: "#FFFFFF",
              }}
            >
              TH
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  color: "#93C5FD",
                }}
              >
                THRON.SITE
              </span>
              <span style={{ fontSize: 15, color: "#CBD5E1" }}>
                Plateforme Officielle de la Communauté Thron
              </span>
            </div>
          </div>

          <div
            style={{
              padding: "10px 20px",
              borderRadius: 999,
              background: "rgba(37, 99, 235, 0.25)",
              border: "1px solid #60A5FA",
              fontSize: 18,
              fontWeight: 700,
              color: "#DBEAFE",
            }}
          >
            Application Web & Mobile (PWA)
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontSize: 68,
              fontWeight: 800,
              lineHeight: 1.05,
              color: "#FFFFFF",
              letterSpacing: "-0.02em",
            }}
          >
            THRON HOUNTO
          </div>
          <div
            style={{
              fontSize: 30,
              color: "#E2E8F0",
              maxWidth: 960,
              lineHeight: 1.35,
              fontWeight: 500,
            }}
          >
            Communauté Mondiale des Lignées & Temples Thron — Annuaire, Généalogie, Togoun thronton, Tognon, Nouyin thronton et Thronhi.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(148, 163, 184, 0.3)",
            paddingTop: 22,
            fontSize: 20,
            color: "#CBD5E1",
          }}
        >
          <span>Thron Kpéto Déka Alafia • Thron kpétové • Thron gokaodja kpéto déka</span>
          <span style={{ color: "#60A5FA", fontWeight: 700 }}>Bénin & Diaspora</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
