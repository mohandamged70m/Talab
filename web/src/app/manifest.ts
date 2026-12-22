import type { MetadataRoute } from "next";
import { BRAND_BACKGROUND, BRAND_ORANGE } from "@/lib/brand";

// PWA manifest (ticket 01 shell; share_target added in ticket 07 —
// GET text/title/url params land on /share-target, Android-first).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "طلب — Talab",
    short_name: "طلب",
    description: "مدير طلبات واتساب للبائعين الصغار",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: BRAND_BACKGROUND,
    theme_color: BRAND_ORANGE,
    lang: "ar",
    dir: "rtl",
    share_target: {
      action: "/share-target",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
