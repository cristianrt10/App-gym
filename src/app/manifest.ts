import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hunter System",
    short_name: "Hunter",
    description: "Fitness RPG: train, recover and level up.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#030305",
    theme_color: "#030305",
    categories: ["health", "fitness", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Training", url: "/training", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Nutrition", url: "/nutrition", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Missions", url: "/missions", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
