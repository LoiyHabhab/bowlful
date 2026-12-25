# Bowlful

A party game about the people in the room. Everyone writes a few names, places and inside jokes, then teams guess the same cards three ways: **describe it**, **one word**, **act it out**. If the room wants more, add a bonus round under a blanket.

<p><img src="screenshots/home.png" width="230" alt="Home screen"> <img src="screenshots/turn.png" width="230" alt="A turn in progress"> <img src="screenshots/round.png" width="230" alt="Start of round two"></p>

This is a web test version, made to find out whether real groups enjoy it before building a native app. "Bowlful" is a working title.

## How it works
- One static page, no server, accounts, ads or tracking. The game is saved on the host's phone.
- Guests scan a code, write cards on their own phone, and get a code back for the host to scan. The cards travel inside that code.
- Writing ideas change with the crowd: friends, family, work, New Year's Eve, a wedding or kids.
- Play in 2 to 4 teams, or **All together** when there are only two or three of you.
- **Quick game** starts straight away with ready-made cards.
- Save a group to keep its players, cards and wins on that phone.
- After the first visit it also works with no signal, and can be added to the home screen.
- "Test notes" on the home screen counts games and replays on that phone only.

Testing with real people? See [PLAYTEST.md](PLAYTEST.md).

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
| `src/state.js` | What is saved on the phone |
| `src/setup.js` | Screens before the game |
| `src/play.js`, `src/end.js` | Turns, then results |
| `src/guest.js` | Card writing, also used on guests' phones |
| `src/art.js`, `src/sound.js` | The bowl character, icons and sounds |
| `src/decks.js` | Ready-made cards and writing ideas |
| `src/sw.js` | Offline support |

Uses [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) and the Bowlby One font (SIL OFL 1.1, see `docs/FONT-LICENSE.txt`).
