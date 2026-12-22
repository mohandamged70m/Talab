// Render PWA PNG icons + favicon.ico from public/icon.svg (sharp ships with Next).
// Run: node scripts/generate-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const svg = await readFile(new URL("../public/icon.svg", import.meta.url));

// The mark's tile is #0c0a09, so padding blends seamlessly into it.
async function render(out, size, { pad = 0, bg = "#0c0a09" } = {}) {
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

// favicon.ico = a 32×32 PNG wrapped in an ICO container (Next serves src/app/favicon.ico).
const png32 = await sharp(svg).resize(32, 32).png().toBuffer();
const ico = Buffer.alloc(22);
ico.writeUInt16LE(0, 0); // reserved
ico.writeUInt16LE(1, 2); // type: icon
ico.writeUInt16LE(1, 4); // image count
ico.writeUInt8(32, 6); // width
ico.writeUInt8(32, 7); // height
ico.writeUInt8(0, 8); // palette size
ico.writeUInt8(0, 9); // reserved
ico.writeUInt16LE(1, 10); // color planes
ico.writeUInt16LE(32, 12); // bits per pixel
ico.writeUInt32LE(png32.length, 14); // payload size
ico.writeUInt32LE(22, 18); // payload offset
await writeFile(
  new URL("../src/app/favicon.ico", import.meta.url),
  Buffer.concat([ico, png32]),
);
console.log("favicon.ico", 32);
