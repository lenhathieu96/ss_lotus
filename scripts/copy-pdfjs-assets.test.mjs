import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyPdfJsAssets, pdfJsAssetFolders } from './copy-pdfjs-assets.mjs';

test('copies every PDF.js runtime asset folder into public/pdfjs and replaces stale files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pdfjs-assets-'));
  try {
    for (const folder of pdfJsAssetFolders) {
      await mkdir(join(root, 'node_modules/pdfjs-dist', folder), { recursive: true });
      await writeFile(join(root, 'node_modules/pdfjs-dist', folder, 'asset.bin'), `${folder}-v2`);
    }
    await mkdir(join(root, 'public/pdfjs/wasm'), { recursive: true });
    await writeFile(join(root, 'public/pdfjs/wasm/stale.bin'), 'old');

    await copyPdfJsAssets(root);

    for (const folder of pdfJsAssetFolders) {
      assert.equal(await readFile(join(root, 'public/pdfjs', folder, 'asset.bin'), 'utf8'), `${folder}-v2`);
    }
    assert.deepEqual(await readdir(join(root, 'public/pdfjs/wasm')), ['asset.bin']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
