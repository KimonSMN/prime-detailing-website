import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const images = {
  "exterior-detailing": "src/assets/services/maintenance-wash.png",
  "interior-detailing": "src/assets/home/full.png",
  "paint-correction": "src/assets/home/paint.png",
  "ceramic-coating": "src/assets/home/ceramic.png",
};

await mkdir("public/detailing", { recursive: true });
await Promise.all(Object.entries(images).flatMap(([name, file]) =>
  [640, 960].map(width => sharp(file).rotate().resize(width, Math.round(width * 2 / 3), { fit: "cover", position: "attention" })
    .webp({ quality: 81 }).toFile(`public/detailing/${name}-${width}.webp`)),
));
