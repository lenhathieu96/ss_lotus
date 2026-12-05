import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Decoder, font and colour-profile folders the PDF.js viewer loads at runtime. */
export const pdfJsAssetFolders = ['wasm', 'cmaps', 'standard_fonts', 'iccs'];

/**
 * Copy PDF.js runtime assets into public/pdfjs so the reader can serve them same-origin.
 * Scanned books use JBIG2/JPEG 2000 images and CJK fonts; without these files such pages
 * paint blank. The copy is generated (git-ignored) so it always matches the installed version.
 */
export async function copyPdfJsAssets(root = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const source = join(root, 'node_modules/pdfjs-dist');
  const target = join(root, 'public/pdfjs');
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  for (const folder of pdfJsAssetFolders) {
    await cp(join(source, folder), join(target, folder), { recursive: true });
  }
  return target;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await copyPdfJsAssets();
}
