# FunnyGames web release

The shared public GitHub Actions publisher invokes `node .funnygames/build.mjs`.
Supply `GODOT_BIN` as an absolute path to the official Godot 4.7.2 stable editor,
with matching 4.7.2 Web export templates installed. The editor archive and template
checksums are pinned by the shared workflow; the adapter rejects another engine version.

Set both `GAME_RELEASE_ID` (`<40 lowercase hex commit SHA>-<run ID>-<attempt>`) and
`GAME_BASE_PATH` (`/releases/<the same release ID>/`). The adapter imports from
source and exports the existing Web preset into `dist`. It never fetches runtime assets.
All generated resource URLs remain relative to `index.html`, so the complete directory
can be served from its immutable release path without an index fallback.

The web-specific Compatibility renderer override is already in `project.godot`;
imports explicitly use Compatibility while the native Mobile profile remains intact.
The export uses no threads, GDExtensions, service worker, or cross-origin isolation.
On a clean checkout, the initial CSV import can report the two not-yet-generated
translation resources; only those diagnostics are allowed, and both generated files
are verified before export. All other import and export errors fail the build.

Saves keep the existing `user://save.cfg` schema (version 1). Godot stores it at
`/userfs/godot/app_userdata/OpenHole/save.cfg` in the `/userfs` IndexedDB database.
The release directory is not part of that namespace; updates on the same canonical
game origin keep the settings and records. Browser storage remains local to that
origin and its embedding context.

The exported `licenses/` directory preserves the game, Kenney and Rubik notices,
plus Godot's MIT license and full third-party copyright notices from 4.7.2 stable.
The adapter does not modify the existing Android build or test workflow.

Validation:

```sh
node --test .funnygames/build.test.mjs
"$GODOT_BIN" --headless --path . -s tests/run_tests.gd
GAME_RELEASE_ID=<sha>-<run>-<attempt> GAME_BASE_PATH=/releases/<sha>-<run>-<attempt>/ node .funnygames/build.mjs
```
