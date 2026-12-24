# Last Station room server

Relays player presence for **Last Station** rooms (2 to 10 players). The game page lives at
https://chris2pr.com/play/last-station/ and connects here over WebSocket. All game rules run in the
host player's browser; this server only passes each player's shared state to the others in the room.

- Render service: `fgwf-last-station` (see the repository's `render.yaml`), address
  `https://fgwf-last-station.onrender.com`. If Render gives it another address, change `SERVER` in
  `play/last-station/js/net.js`.
- Health check: `/healthz`. Room count: `/stats`.
- Rooms live in memory, so a restart ends rounds in progress. Keep `numInstances: 1`.
- The free plan sleeps when nobody plays; the first player may wait up to a minute.

```
npm install
npm start      # ws://localhost:3000/?room=ls-abcd
npm test
```
