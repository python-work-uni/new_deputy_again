export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      name: "harbourline — Kestrel Pavilion",
      short_name: "harbourline",
      description: "Rostering, timesheets and payroll for Kestrel Pavilion.",
      start_url: "/home",
      scope: "/",
      display: "standalone",
      theme_color: "#3d1cba",
      background_color: "#ffffff",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    {
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    },
  );
}
