// Generates src/langs/<tag>.js: one tiny MAIN-world script per language that hands
// the chosen language to src/inject.js. Content scripts can't take parameters, and
// chrome.storage is async (too late for document_start), so the value is baked in.
// Run after editing LANGUAGES: node scripts/gen-langs.mjs
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { LANGUAGES, navigatorLanguages } from '../src/languages.js';

const dir = new URL('../src/langs/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) await rm(new URL(f, dir));
for (const tag of LANGUAGES) {
  await writeFile(
    new URL(`${tag}.js`, dir),
    `self.__localeWebsiteLangs__ = ${JSON.stringify(navigatorLanguages(tag))};\n`,
  );
}
console.log(`Generated ${LANGUAGES.length} language files.`);
