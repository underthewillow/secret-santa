// Turns assets/app-icon.svg into the PNG icons phones use for the Home Screen.
// Run with: npm run icons   (only needed when the icon design changes)
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../assets/app-icon.svg', import.meta.url));

const outputs = [
  ['public/apple-touch-icon.png', 180],
  ['public/icon-192.png', 192],
  ['public/icon-512.png', 512],
];

for (const [file, size] of outputs) {
  await sharp(svg, { density: 300 }).resize(size, size).png().toFile(file);
  console.log(`wrote ${file} (${size}x${size})`);
}
