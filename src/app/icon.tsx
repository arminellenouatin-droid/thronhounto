import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0A1628",
          borderRadius: 8,
          border: "2px solid #2563EB",
          color: "#FFFFFF",
          fontSize: 16,
          fontWeight: 800,
          letterSpacing: "-0.04em",
        }}
      >
        TH
      </div>
    ),
    { ...size }
  );
}
