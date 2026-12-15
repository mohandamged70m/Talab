// Render PWA PNG icons from public/icon.svg (sharp ships with Next).
// Run: node scripts/generate-icons.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const svg = await readFile(new URL("../public/icon.svg", import.meta.url));

async function render(out, size, { pad = 0, bg = "#0f766e" } = {}) {
  const inner = size - pad * 2;
  const icon = sharp(svg).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: await icon, left: pad, top: pad }])
    .png()
    .toFile(fileURLToPath(new URL(`../public/${out}`, import.meta.url)));
  console.log(out, size);
}

await render("icon-192.png", 192);
await render("icon-512.png", 512);
await render("icon-maskable-512.png", 512, { pad: 102 }); // ~20% safe-zone padding
await render("apple-touch-icon.png", 180);
