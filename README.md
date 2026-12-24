# Midnight Chamber

《午夜弹局》 is a four-player, private-room tactics game. Players share a room code, draft one of three talents, and play against a server-authoritative six-chamber cylinder.

## Run locally

```sh
npm install
npm run dev
```

Open `http://localhost:5173`. Private rooms support three to eight players. Share the room link with at least two other players; a match starts when every occupied seat is online.

## Character models

The curated pool is 32 different operators: 阿米娅、凯尔希、能天使、德克萨斯、拉普兰德、陈、史尔特尔、斯卡蒂、艾雅法拉、安洁莉娜、铃兰、星熊、塞雷娅、伊芙利特、夜莺、闪灵、临光、泥岩、W、幽灵鲨、令、年、夕、煌、伊内丝、早露、澄闪、缪尔赛思、菲亚梅塔、黍、黑、白面鸮.

Their original metadata is kept in `src/data/characters.json`. At match start the server assigns four distinct characters, and the browser requests only those four GLBs; no character models are downloaded in the lobby. The 32 source files total 32.60 MiB and the optimized static models total 6.02 MiB. They are processed with Meshopt geometry compression and WebP textures, with no extra storage service or paid Cloudflare binding.

To regenerate them from the supplied character pack:

```sh
npm run models:prepare -- --source "path/to/arknights-character-console-v1.0.0"
```

Model attribution, non-commercial terms, IP disclaimer, and the compression modification are in `ASSET-USAGE.md` and `NOTICE`. The pack's models are CC BY-NC 4.0; this game is a non-commercial fan project. That license does not grant rights to the Arknights characters or other third-party IP.

## Deploy on Cloudflare Free

1. Create a Cloudflare account and keep it on the Workers Free plan.
2. Run `npx wrangler login`.
3. Run `npm run deploy`.

The Worker serves the built Vite assets and routes private room traffic to one SQLite-backed Durable Object per room. Match state and random outcomes are resolved in that Durable Object. WebSocket sessions use the hibernation API; game state is sent on room events rather than at a fixed tick rate.

Cloudflare Free currently includes daily Durable Objects request and duration quotas. Requests include WebSocket messages and alarms. If a free limit is exceeded, further Durable Object operations can fail until the quota resets. This project does not provision paid services or add a billing integration. Do not switch the account to Workers Paid if keeping Cloudflare spend at zero is a requirement. Check the current quota and usage in the Cloudflare dashboard before inviting a large group.

Cloudflare references:

- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Durable Object WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

## Current game loop

- Invite-only six-character room codes; no public matchmaking.
- Four seats, private talent draft, 3 durability, and a hidden 3-live / 3-blank chamber order per player.
- Each player gets one main action per turn and may use up to two items per round, with talent/event exceptions.
- The second and third distinct attackers on a player can trigger a crowd effect.
- Late arrivals join as spectators. Reconnecting with the same browser storage restores the original seat.
- Turn deadlines resolve with a server-side random shot; rooms expire after inactivity.

## Project layout

- `src/App.tsx` — React room, draft, match, and spectator UI.
- `src/worker.ts` — API routing, Durable Object room state, turns, reconnects, and alarms.
- `src/shared.ts` — item, talent, event, and message definitions.
- `wrangler.jsonc` — static assets and SQLite Durable Object binding.
- `scripts/prepare-models.mjs` — selected-model compression and metadata generation.
- `public/models/` — 32 lazy-loaded optimized GLBs.
