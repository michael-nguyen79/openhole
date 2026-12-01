import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const releaseId = process.env.GAME_RELEASE_ID;
const basePath = process.env.GAME_BASE_PATH;
if (!/^[a-f0-9]{40}-[0-9]+-[1-9][0-9]*$/.test(releaseId ?? '')) {
  throw new Error('GAME_RELEASE_ID must be a full commit SHA, run ID and attempt');
}
if (basePath !== `/releases/${releaseId}/`) {
  throw new Error('GAME_BASE_PATH must match GAME_RELEASE_ID: /releases/{releaseId}/');
}
const godot = process.env.GODOT_BIN;
if (!godot || !path.isAbsolute(godot)) throw new Error('GODOT_BIN must be an absolute editor executable path');
const version = spawnSync(godot, ['--version'], { encoding: 'utf8' });
if (version.status !== 0 || !version.stdout.trim().startsWith('4.7.2.stable.official.')) {
  throw new Error('openhole requires Godot 4.7.2 stable official; received ' + version.stdout.trim());
}
function run(command, args, bootstrapTranslations = false) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  // A clean clone does not contain CSV-generated .translation files. The first
  // editor import reports those project translation references before creating them.
  let diagnostics = `${result.stdout}\n${result.stderr}`;
  if (bootstrapTranslations) diagnostics = diagnostics.replace(/^ERROR: (?:Cannot open file 'res:\/\/i18n\/strings\.(?:en|uk)\.translation'\.|Failed loading resource: res:\/\/i18n\/strings\.(?:en|uk)\.translation\.)$/gm, '');
  if (result.error || result.status !== 0 || /SCRIPT ERROR|Parse Error|^ERROR:/m.test(diagnostics)) {
    throw new Error(`${path.basename(command)} failed: ${result.error?.message ?? result.status}`);
  }
}
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await writeFile('dist/.gdignore', '');
// Import using the Web renderer; project.godot's native renderer remains unchanged.
run(godot, ['--headless', '--editor', '--path', root, '--rendering-method', 'gl_compatibility', '--import', '--quit'], true);
for (const locale of ['en', 'uk']) {
  if (!(await readFile(`i18n/strings.${locale}.translation`)).length) throw new Error('CSV translations were not imported');
}
run(godot, ['--headless', '--path', root, '--export-release', 'Web', path.join(root, 'dist/index.html')]);
// Godot's generated references and the custom loader resolve relative to this entrypoint.
const entry = 'dist' + '/index.html';
let html = await readFile(entry, 'utf8');
html = html.replace('</head>', `<meta name="funnygames-release" content="${releaseId}">\n<meta name="funnygames-base-path" content="${basePath}">\n</head>`);
await writeFile(entry, html);

await mkdir('dist/licenses', { recursive: true });
for (const [source, target] of [
  ['LICENSE', 'LICENSE.txt'], ['CREDITS.md', 'CREDITS.md'],
  ['.funnygames/GODOT-LICENSE.txt', 'GODOT-LICENSE.txt'],
  ['.funnygames/GODOT-COPYRIGHT.txt', 'GODOT-COPYRIGHT.txt'],
  ['assets/fonts/OFL.txt', 'Rubik-OFL.txt'],
  ['assets/kenney/cars/License.txt', 'Kenney-cars-License.txt'],
  ['assets/kenney/chars/License.txt', 'Kenney-chars-License.txt'],
  ['assets/kenney/commercial/License.txt', 'Kenney-commercial-License.txt'],
  ['assets/kenney/furniture/License.txt', 'Kenney-furniture-License.txt'],
  ['assets/kenney/nature/License.txt', 'Kenney-nature-License.txt'],
  ['assets/kenney/roads/License.txt', 'Kenney-roads-License.txt'],
  ['assets/kenney/suburban/License.txt', 'Kenney-suburban-License.txt'],
]) await copyFile(source, `dist/licenses/${target}`);
await rm('dist/.gdignore', { force: true });
console.log(`Built openhole ${releaseId} at ${basePath} (Godot 4.7.2, single threaded Web)`);
