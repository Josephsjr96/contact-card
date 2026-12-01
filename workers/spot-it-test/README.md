# Spot It Cloudflare test deployment

Test game: <https://nuvren-spot-it-test.josephsanjari1996.workers.dev/>

Isolated room service: <https://nuvren-spot-it-test-pvp.josephsanjari1996.workers.dev>

The frontend serves the current intro, menu, solo game, sounds and multiplayer
client. Its root redirects to `/samples/spot-it/`, preserving invitation query
parameters. The test client targets its own room service and SQLite Durable Object
namespace. The portfolio deployment and its existing rooms are unchanged.

## Build

Run `node workers/spot-it-test/build.mjs`. The default Workers subdomain is
`josephsanjari1996`; override it with `CLOUDFLARE_WORKERS_SUBDOMAIN` when necessary.
The ignored `qa/spot-it-cloudflare-build/` directory contains the reviewed
frontend files, Worker modules and `deployment.json` for deployment through the
Cloudflare connector. It contains no deployment credentials.

The bundle includes the game, music controls and room voice-chat assets. This test serves
them as bundled Worker modules, with content types, ETags, HEAD handling and
revalidation caching. Requests therefore count against the Workers request
allowance; this is **not** unlimited Workers Static Assets delivery. The direct
Static Assets upload flow returned `Unauthorized` during the initial test
deployment, so the bundled Worker was used for this low-traffic test.

Both Workers use free-tier-compatible features. No account plan changes or paid
subscriptions were requested. Actual allowances and billing remain account-wide;
this deployment does not change an existing account's plan. See
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).

## Deployment

Upload `worker.mjs` and `rules.mjs` to `nuvren-spot-it-test-pvp` with `ROOMS` bound
to its own `SpotRoom` class. On the first deployment only, use
`migrations: {new_tag: 'v1', new_sqlite_classes: ['SpotRoom']}`. On updates preserve
the existing namespace binding. Enable that Worker's `workers.dev` subdomain.

Upload `router.mjs` and `assets.mjs` to `nuvren-spot-it-test`, with `router.mjs` as
the main module and no resource bindings. Both Workers use compatibility date
`2026-11-23`, sampled logs and traces. Enable the frontend's `workers.dev`
subdomain. There are no new secrets to configure.

## Live checks

```sh
GAME_URL=https://nuvren-spot-it-test.josephsanjari1996.workers.dev/samples/spot-it/ node tests/spot-it-menu.cjs
BASE_URL=https://nuvren-spot-it-test.josephsanjari1996.workers.dev/ PVP_API_URL=https://nuvren-spot-it-test-pvp.josephsanjari1996.workers.dev PLAYER_COUNT=6 node tests/spot-it-pvp.cjs
```

The multiplayer check creates real short-lived test rooms and exercises six
players, capacity, authentication, simultaneous claims, reconnects, a complete
match, rematch and leaving. Rooms expire automatically after two hours.

Difficulty modes are available on this test deployment. Easy and Normal preserve 10 items per card with gentler/original AI pacing, while Crazy uses 20. All room members use the host’s mode. Set `GAME_DIFFICULTY=crazy` in the multiplayer command above to exercise 20-item rooms. `node tests/spot-it-difficulty.cjs` checks mode selection and card layouts locally; `GAME_URL` can target this hosted game.

Voice chat uses this same isolated room host. Enable voice, then hold C (or hold the Talk button on mobile). Microphone access requires permission; audio is relayed live and is not stored.
