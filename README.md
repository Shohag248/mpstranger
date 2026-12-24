# mpstrangers: anonymous real-time chat and dating

mpstrangers pairs people for anonymous one-to-one conversations, with a dating intent for meeting someone new. It includes a live matchmaker, a people-online counter, an admin panel, moderation, and a portable installation backup keyed to a stable install id and host MAC.

## Features

- **Chat and Dating intents:** Pick an allowed area or choose Around the world, pick Chat or Dating, then get matched randomly with one stranger. Dating mode changes the tone, matching headline, and icebreaker suggestions. Everyone stays anonymous: no names, no photos, no sign-up.
- **Modern dark-glass UI:** Frosted glass panels, gradient accents, smooth rise/pop animations, and reduced-motion support, in a single optimized file with no external requests.
- **Around the world:** The worldwide pool bypasses the local region lock and matches people from any area. Local area choices remain available and only match within the selected area.
- **Robust matchmaking:** Pools are separated by mode, location pool, and selected game. Stale sockets are ignored, waiting users are paired oldest first, and periodic matching catches stragglers.
- **Live presence:** Online and waiting counts update on the landing page, matching screen, and admin panel.
- **Moderation:** Users can report or skip a stranger. Reports and IP bans are managed from `/admin`.
- **Stranger profile health (no login):** thumbs up/down rating buttons in the chat header (tap again to clear, changeable any time during the chat, restored on reconnect rejoin). Ratings, reports, blocks, skips, chats and sent counts accumulate on a per-stranger device profile in `/admin`, sorted worst health first (starts at 100, -4 per bad rating, -12 per report, -18 per block, +2 per good). Identity is keyed primarily by the existing browser install id, with an IP + user-agent + language + timezone fingerprint hash recorded only as a secondary signal: a visitor MAC address is not visible over a network, and fingerprint alone never merges different installs, so people sharing one network stay separate records. The stable profile number is the stranger number already shown in chat. Admins can ban a profile's last IP or delete its record; visitor-visible behavior and matching are otherwise unchanged, and profiles ride along in portable export/import backups. The paired stranger sees only a simple Good person / Mixed person / Bad person label in the chat header (no label at all for new profiles or solo-fill partners), never scores or counters.
- **Bengali solo-fill personas:** English, Bangla script, Banglish, and English text with Bangla words woven in (code-mixed), mirroring the visitor's script, with expanded everyday dialogue and short two-part story anecdotes in every style, always at human typing pace. Admins can also pause solo fill in `/admin`; while paused, visitors simply keep searching for a real person.
- **Portable identity:** Export and import backups preserve the install id, host MAC fingerprint, config, reports, and bans when moving to another domain or host.

Rooms and messages persist in `server/chatstore.json` for reconnect sync and are deleted automatically 24 hours after a room ends. Moderation records and configuration persist in `server/data.json`.

## Matching pools

The server creates separate queues for every combination of:

1. Pool: a normalized local area or the worldwide pool.
2. Mode and game fields kept for protocol compatibility.

Chat and Dating are client-side intents over the same random matching pools, so matches stay instant and the worldwide pool stays large.

## Performance, worldwide access, and accessibility

- The single-file frontend is cached in memory and served with Brotli or gzip, ETag validation, and revalidation headers.
- The hero image is resized for the rendered hero size, and the app has no external font requests, so slow or blocked third-party font services cannot delay first paint.
- Matchmaking uses indexed queues per pool instead of scanning every connected client on each tick.
- Presence broadcasts are single-pass, debounced, and suppressed when unchanged.
- WebSocket heartbeats remove half-open mobile and international connections. Browsers resume an interrupted search after reconnecting.
- Request bodies and WebSocket payloads are bounded to limit abuse and accidental memory growth.
- Controls have visible keyboard focus, labels, dialogs, live game status, conversation log semantics, reduced-motion support, larger touch targets, and higher-contrast muted text.
- For public worldwide deployment, run the server behind HTTPS. Browsers then use secure WebSockets automatically from the same origin.

## Realtime sync, persistence, and safety

The transport is a single persistent WebSocket per client (`/ws`) with automatic reconnect and jittered backoff, so messages, typing indicators, and game moves arrive instantly without page refreshes. The app is self-hosted on Node.js, so no external realtime account is needed; the same_origin WebSocket works behind any HTTPS proxy.

- **Persistent rooms and messages:** Every match creates a `room_id`. Each chat message is saved by the server with a per-room sequence number, the sender's anonymous session hash, the text, a server-side `created_at` timestamp, and a `status` of `sent`, `delivered`, or `read`. Game invites, moves, and closes are stored in the same room history as `game_event` records. Records live in `server/chatstore.json` and survive refreshes and server restarts.
- **Anonymous session:** On first visit the browser generates a random UUID and keeps it in `localStorage`. No account or real identity is involved. The server stores only a SHA-256 hash of that id.
- **Reconnection and catch-up:** When a socket drops or the page reloads, the client reconnects with its session id and room cursor. The server rejects rejoins from foreign sessions, swaps the new socket into the room, and returns every message after the client's last seen sequence number. After a full page reload the client requests the whole room history. Messages sent while a partner is away are delivered through this catch-up.
- **Optimistic sending:** Outgoing messages render immediately with a temporary client id and a "sending" state. The server reply (`msgAck`) carries the confirmed sequence number, message id, and timestamp, which replaces the temporary entry in place. Retried sends with the same client id are deduplicated by the server, so reconnect replays never create copies.
- **Presence and grace period:** Heartbeats detect dead connections. If a stranger drops, the room stays alive for 30 seconds (configurable with `DISCONNECT_GRACE_MS`) so a refresh or brief signal loss rejoins the same conversation instead of ending it. Explicit Skip, End, Report, or Block ends the room immediately.
- **Safety:** Room access is enforced server-side: a session can only read or write inside its own active room. Controls include Skip/Next, End, Report, and Block (blocked pairs are never matched together again and the block list is part of portable backups). Chat sending is rate limited to 15 messages per 5 seconds per client.
- **Retention rule:** Chats are kept for 24 hours after a room ends so dropped connections can reconnect and reports can be reviewed, then rooms and messages are deleted automatically. Active rooms are never pruned. This is stated in the site copy on the landing page.

## Quick start

```bash
npm install
npm run build
npm run server
```

Open:

- Site: `http://localhost:3000/`
- Admin: `http://localhost:3000/admin`

Default admin password: `meherpur-admin`

Change the password in the admin panel after deployment.

## Deployment notes

- Run `npm run build` after frontend changes so `dist/index.html` matches `src/`.
- Real-domain deployment: one Node server serves the frontend, WebSocket API, and `/admin` from a single origin, behind Docker + Caddy (`Dockerfile`, `docker-compose.yml`, `Caddyfile`) for automatic HTTPS, or plain Node 20 behind any HTTPS reverse proxy. See `PUBLISH.md`. The frontend is chat-only.
- **Admin panel (`/admin`) controls everything:** live visitors and stranger profiles (health-based moderation), reports, bans, the website feedback inbox, timing and limits, region lock, solo-fill on/off and pause, maintenance mode, full copy/theme customization with drag-and-drop section order and Publish, portable backup export/import, and a System & services health check (server, frontend build, storage, matchmaking pools, and all counts at a glance).
- Website feedback: visitors can report bugs, connection problems, slowness, or suggestions from the home page, matching screen, and chat header. Messages land in a dedicated admin inbox (rate limited per visitor) so site problems get fixed before they affect everyone.
- Releases: one polished domain zip per release (current: v1.7.1, see `VERSION.txt`): `mpstrangers-vX.Y.Z.zip` containing the full project (prebuilt `dist/`, source, backend, Docker/Caddy for a real domain). Static-host variants (Netlify, Cloudflare Pages, Render) no longer ship. To cut a release: bump `version` in `package.json` (and the matching entries in `package-lock.json`), update `VERSION.txt`, run `npm run build`, then zip the project folder as `mpstrangers-vX.Y.Z/`, excluding `node_modules`, `.env`, the local `server/data.json` / `server/chatstore.json` files, and any previous release zips.
- Serve the Node app behind HTTPS so browsers can use secure WebSockets.
- Back up `server/data.json` (settings and moderation) and `server/chatstore.json` (rooms kept for the 24-hour retention window), or use the admin panel's Export backup button for settings and moderation. Chat contents are intentionally not included in exports.
- Importing a backup on a new host restores settings and preserves the installation identity.

## Project layout

```text
server/
  server.mjs       HTTP, WebSocket, matchmaking, games, and admin API
  bot.mjs          Solo-fill conversation replies and natural leave timing
  data.json        Persisted config, reports, bans, and install identity
  chatstore.json   Persisted rooms, messages, and blocked pairs (24h retention)
src/
  App.tsx          Client state and realtime message handling
  lib/realtime.ts  WebSocket client and shared realtime types
  components/
    Landing.tsx    First-screen mode, game, and area selection
    Matching.tsx   Live matching screen
    ChatRoom.tsx   Chat, reports, and game panel hosting
    GamePanel.tsx  Tic-Tac-Toe and Connect Four boards
    AdminPanel.tsx Admin controls, moderation, and backups
```

## Security notes

- Protect `/admin` with a strong password and an HTTPS reverse proxy.
- IP bans are useful for moderation but can be bypassed by changing networks.
- If the app sits behind a public reverse proxy, set `TRUST_PROXY=1` so real client addresses are read from `X-Forwarded-For`. A local proxy on a private address is trusted automatically; direct clients cannot spoof forwarded addresses.
- Treat `server/data.json` as private because it contains moderation data.
