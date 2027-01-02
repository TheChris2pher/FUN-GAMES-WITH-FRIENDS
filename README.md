# chris2pr games

Free browser games website.

## Put it online (GitHub Pages, free)
1. Create a public GitHub repository named `fun-games-with-friends`.
2. Add file → Upload files → drag in ALL files and folders from this ZIP (index.html must be at the top level, not inside another folder). Commit.
3. Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.
4. After 1–2 minutes the site is live at https://chris2pr.com/

## Add a new game
Add an entry to `content/games.json`, put its images in `fun-games-with-friends/assets/img/` and a square logo in `fun-games-with-friends/assets/img/icons/` (`logo` in the entry), then run `node build.mjs` and upload the changed files.

The site is served at https://chris2pr.com/fun-games-with-friends/ (the `fun-games-with-friends/` folder). The old top-level addresses (chris2pr.com/, /games/..., /about.html ...) are small redirect pages made by `node build.mjs`.

## Guides
Guides are in `content/guides.json`. Each one is shown on the page of the game named in `game`.

## Contact form
The form opens Gmail with the message filled in. To receive messages without that step, put a form service address (for example Formspree) in `content/site.json` → `contactEndpoint` and run `node build.mjs`.

## AdSense
Put your `ca-pub-...` id in `content/site.json` → `adsense.client` (and ad slot ids if you make ad units), run `node build.mjs`, upload. AdSense needs your own domain.
