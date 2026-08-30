import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');

async function main() {
  const anySource = path.join(publicDir, 'pwa-icon-source.svg');
  const maskableSource = path.join(publicDir, 'pwa-icon-maskable-source.svg');

  await sharp(anySource).resize(192, 192).png().toFile(path.join(publicDir, 'pwa-192.png'));
  await sharp(anySource).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-512.png'));
  await sharp(maskableSource).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-512-maskable.png'));
  await sharp(maskableSource).resize(180, 180).flatten({ background: '#4f46e5' }).png().toFile(
    path.join(publicDir, 'apple-touch-icon.png')
  );

  console.log('Icons generated.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
