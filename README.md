# Bowlful

A party game about the people in the room. Everyone adds names, places and inside jokes, then teams guess the same cards three ways: **describe it**, **one word**, **act it out**.

<p><img src="screenshots/home.png" width="230" alt="Home screen"> <img src="screenshots/turn.png" width="230" alt="A turn in progress"> <img src="screenshots/over.png" width="230" alt="Final score"></p>

This is a web test version, made to find out whether real groups enjoy it before building a native app. "Bowlful" is a working title.

## How it works
- One static page, no server, accounts, ads or tracking. The game is saved on the host's phone.
- Guests scan a code, write cards on their own phone, and get a code back for the host to scan. The cards travel inside that code.
- "Test notes" on the home screen counts games and replays on that phone only.

## Run it
```bash
npm install
npm run build
npm test
```
`npm run e2e` plays a full game in a browser and needs Playwright. The built page is `docs/index.html`.

## Put it online
In the repository's Settings > Pages, choose "Deploy from a branch", then `main` and `/docs`. Joining from other phones needs the page to be online over HTTPS.

## Layout
| Path | What it is |
|---|---|
| `src/rules.js` | Game rules, with no screen code |
| `src/app.js` | Screens |
| `src/art.js` | The bowl character and icons |
| `src/cards.js` | Starter cards |

Uses [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) and the Bowlby One font (SIL OFL 1.1, see `docs/FONT-LICENSE.txt`).
