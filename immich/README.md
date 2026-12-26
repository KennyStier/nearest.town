# nearest.town for Immich

Use nearest.town's lookup for US town names in [Immich](https://immich.app),
in place of the built-in one.

**Unofficial.** This isn't supported by the Immich project. It was tested on
Immich v4.0.1, and an Immich update could disable it. Please don't report
problems with it to the Immich team.

## Why

Immich names a photo's town by finding the closest point in GeoNames'
`cities500` list, within 25 km. That goes wrong in two ways:

- **Missing towns.** Small towns that aren't in the list can never be picked.
  Millhousen, Indiana is one of them, so photos taken there were labelled with
  a neighboring town.
- **No boundaries.** Each town is a single point, so a photo taken inside one
  town can be labelled with a neighbor whose point happens to be closer.

nearest.town uses about 32,000 US Census places. It checks which town's boundary
the photo is inside, and only then falls back to the nearest town center.

## How it works

Immich has no setting for this, but its place lookups go through one function,
`reverseGeocode()`. This patch wraps that function when Immich starts:

1. Immich does its normal lookup.
2. If the country isn't the United States, that answer is kept.
3. For US photos, the city and state come from nearest.town's code instead.
4. If the photo is outside every town and more than 25 km from the nearest one,
   or the lookup fails, Immich's own answer is kept.

Everything runs locally: photo locations aren't sent to nearest.town, and
Immich's own files aren't edited.

| File | Purpose |
|---|---|
| `register.mjs` | Loaded at startup; attaches the patch to Immich's map code |
| `patch.mjs` | The rules above, plus state names (`IN` to `Indiana`) |
| `../api/` | nearest.town's lookup code and Census data |

## Install

1. Back up your Immich database.
2. Clone this repo somewhere permanent on your Immich server:

   ```sh
   git clone https://github.com/KennyStier/nearest.town /path/to/nearest.town
   ```

3. Add the volume and the environment variable to `immich-server` in your
   `docker-compose.yml`, keeping what's already there:

   ```yaml
   services:
     immich-server:
       volumes:
         - /path/to/nearest.town:/nearest-town:ro
       environment:
         NODE_OPTIONS: --import=/nearest-town/immich/register.mjs
   ```

   If you already set `NODE_OPTIONS`, add this to the existing value, separated
   by a space.

4. Recreate the container:

   ```sh
   docker compose up -d immich-server
   ```

New US photos now get their town from nearest.town. The first lookup logs a line
starting with `[nearest-town] loaded`.

**Don't move or delete the cloned folder** while these lines are in place, or
Immich won't start.

## Existing photos

Photos already in Immich keep their old names until their metadata is extracted
again. To update them, run the **Extract Metadata** job for all assets from
Immich's administration pages. This can take a while on a large library.

Apps, kiosks and photo frames may show the old names until they refresh.

## Trade-offs

- US only. Photos from other countries keep Immich's names.
- Names follow Census places, so New York neighborhoods such as Manhattan become
  "New York".
- Some boundaries extend over water, so a photo taken on a shoreline can be
  labelled with the city on the other side.
- Each Immich process that does US lookups holds the town data in memory: allow
  up to about 200 MB.

## Updating

- **Immich:** after an upgrade, check that a new US photo gets the town you
  expect, and look for problems in the log:

  ```sh
  docker compose logs immich-server | grep nearest-town
  ```

- **Town data:** run `git pull` in the cloned folder, then
  `docker compose restart immich-server`.

## Uninstall

Remove the volume and `NODE_OPTIONS` lines, then run
`docker compose up -d immich-server`. To bring back Immich's own names on
existing photos, run Extract Metadata for all assets again.
