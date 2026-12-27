# Doodlemat

A drawing and guessing game for the browser, part of [Fun Games With Friends](https://chris2pr.com/).

- **Game page:** https://chris2pr.com/play/doodlemat/ (`play/doodlemat/` in the website repository)
- **Online rooms:** https://fgwf-doodlemat.onrender.com (this folder, on Render)

## Open it straight away

Double-click `index.html` (keep `words-data.js` next to it). "Play on one screen" works without the internet. Online rooms need the server below.

## Turn on online rooms (Render, once)

1. Open https://render.com/deploy?repo=https://github.com/TheChris2pher/FUN-GAMES-WITH-FRIENDS and sign in.
2. Press **Apply**. Render reads `render.yaml` and creates the service `fgwf-doodlemat`.

If Render gives the service another address, change `server` in `game/config.js`, run `npm run build`, and copy `public/index.html` and `public/words-data.js` to the website's `play/doodlemat/`.

The free plan sleeps when nobody plays, so the first room can take up to a minute. Rooms live in memory: keep one instance, and expect a restart to end running games.

## Change the game

| What | Where |
| --- | --- |
| Words, meanings, pictures | `public/words-data.js` (see below) |
| Rules, scoring, pause lengths | `game/room.js` |
| Server address, public rooms on or off | `game/config.js` |
| Pages, colors, avatars, drawing, sounds | `src/` |

After a change (Node.js 20 or newer):

```
npm install
npm test
npm run build
npm start        # http://localhost:3000
```

Then copy `public/index.html` and `public/words-data.js` to `play/doodlemat/`, and deploy the server again on Render (**Manual Deploy**, **Deploy latest commit**).

## Words and auto draw

There are over 11,000 English words in four levels: Easy, Medium, Hard and Expert. "Easy to Expert" gets harder each round. Every word has a meaning and a picture, which only the drawer receives.

In `words-data.js`, `levels` holds four lists. Each word is `["mango", "a sweet yellow fruit", 12]`, where 12 is the picture's place in `sketches`. A fourth value, like `"fish"`, means the picture shows the closest thing instead of the word itself. To add a word, copy the line of a word with a fitting picture and change its name and meaning.

Credits are in `CREDITS.txt` and at the bottom of the game's first page. Keep them there: the picture licenses ask for it.

## Public rooms

"Play with anyone" is built but switched off (`publicRooms` in `game/config.js`). Add a word filter and a way to report players before you turn it on.
