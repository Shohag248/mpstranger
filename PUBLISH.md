# Publishing mpstrangers on a real domain

This guide ships inside the release zip (`mpstrangers-v1.7.1.zip`, see `VERSION.txt`). Unzip it and run the steps below from the unzipped `mpstrangers-v1.7.1` folder.

The included Docker setup runs the full app (frontend, matchmaking server,
and admin panel) behind Caddy, which automatically provisions and renews a
Let's Encrypt HTTPS certificate for your domain.

## Quick start (domain on a VPS or any Docker host)

1. Point DNS at your server: create an `A` record for your domain
   (for example `chat.yourdomain.com`) with the server's public IP.
   Make sure ports 80 and 443 are open.
2. Copy the environment template and set your values:

   ```bash
   cp .env.example .env
   # edit .env: DOMAIN=chat.yourdomain.com and a long random ADMIN_PASSWORD
   ```

3. Build and start:

   ```bash
   docker compose up -d --build
   ```

4. Open `https://chat.yourdomain.com` and `https://chat.yourdomain.com/admin`.
   Log in with the `ADMIN_PASSWORD` from `.env`.

Settings, branding, reports, bans, and the 24-hour chat store persist in the
`mpdata` Docker volume. Back them up with the admin panel's Export button,
and back up the volume (`docker volume inspect`) on your normal schedule.

## What admins can control (`/admin`)

- **Stranger profiles:** device profiles with a health score built from thumbs ratings (-4 bad, +2 good), reports (-12) and blocks (-18), sorted worst first, with search and Ban IP / Delete actions. No login: the profile is keyed by the browser install id, with IP and browser fingerprint recorded as secondary signals. Partners see only a simple Good/Mixed/Bad person label in chat, never scores or history.
- **Live visitors:** see everyone online right now (anonymous number,
  location, state, IP, time online) and Disconnect or Ban IP per visitor.
  The list auto-refreshes every 5 seconds.
- **Reports and bans:** resolve, ban from a report, dismiss, delete reports,
  add/remove banned IPs, and clear blocked stranger pairs.
- **Website feedback:** messages visitors send from the site itself (report a problem or suggest an improvement buttons on the home page, matching screen, and chat header) land in a dedicated inbox here, separate from stranger reports, with a new-message count, category badges (bug, connection, slow, suggestion, other), the screen the message came from, and Mark reviewed / Delete actions. Use it to spot and fix problems before they affect everyone.
- **System & services:** a one-glance health check of every part of the site: chat server uptime, Node version and memory, frontend build present, runtime config, data storage writability and file sizes, stored chats/messages, stranger profiles, reports, feedback, bans and blocked pairs, matchmaking pools with waiting counts, and the active toggles (region lock, solo fill and its pause, maintenance). Auto-refreshes every 5 seconds, with a Check now button.
- **Timing & limits:** solo fill wait, reconnect grace, chat retention hours,
  max message length, and chat rate limiting. All apply immediately on save.
- **Settings:** region lock, allowed locations, default location, solo fill on/off, pause solo fill, and maintenance mode. While paused, visitors keep searching for a real person instead of starting a solo-fill room.
- **Customize everything:** site name, hero text, subtitle, footer, colors,
  interest suggestions, How it works and House rules copy, section order
  (drag and drop), then Publish.
- **Backup:** export/import the portable backup (install identity, config,
  reports, bans, blocks). Chat contents are never included in exports.

## Alternative: plain Node host (no Docker)

- `npm install && npm run build`, then `npm start` (or `node server/server.mjs`)
  with `PORT`, `DATA_DIR` (a persistent folder), `ADMIN_PASSWORD`, and
  `PUBLIC_DOMAIN` set, behind an HTTPS reverse proxy. The single server
  serves the page, the WebSocket API, and `/admin` from one origin.

## Notes

- The app practices anonymous chatting: no accounts, names, or photos.
  Chats auto-delete after the retention period set in the admin panel
  (default 24 hours), and this is stated in the site copy.
- Set a strong `ADMIN_PASSWORD`. If you later change it in the admin panel
  while `ADMIN_PASSWORD` is set in the environment, the environment value
  wins again on restart.
