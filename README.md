# Fun Games With Friends

Free browser games website: ACHOTA DRIVES and QuizRush.

## Put it online (GitHub Pages, free)
1. Create a public GitHub repository named `fun-games-with-friends`.
2. Add file → Upload files → drag in ALL files and folders from this ZIP (index.html must be at the top level, not inside another folder). Commit.
3. Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.
4. After 1–2 minutes the site is live at https://thechris2pher.github.io/fun-games-with-friends/

## Add a new game
Add an entry to `content/games.json`, put its images in `assets/img/`, then run `node build.mjs` and upload the changed files.

## AdSense
Put your `ca-pub-...` id in `content/site.json` → `adsense.client` (and ad slot ids if you make ad units), run `node build.mjs`, upload. AdSense needs your own domain.
