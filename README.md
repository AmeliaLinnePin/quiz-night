# Quiz night

A live multiplayer quiz in the style of a classroom quiz show. A host shows
questions on a big screen; players join on their phones with a 6-digit code
or a QR code, and quick right answers score the most points.

It runs as a Claude artifact: https://claude.ai/artifact/Jyzn8m7rn83Wad7EpaCRf5

## Who can do what

Access comes from how the artifact is shared on claude.ai:

| Access      | Can                                                        |
|-------------|------------------------------------------------------------|
| Editor      | Host games, make and edit quizzes, upload pictures and songs |
| Contributor | Join games as a player                                     |
| Viewer      | Open the page, but not join                                |

Everyone needs to be signed in to Claude.

## Files

Plain HTML, CSS and JavaScript modules. There is no build step: the files
run in the browser exactly as written.

```
index.html          markup for the four screens; loads the CSS and js/main.js
css/
  base.css          brand colours, fonts, buttons, form fields
  home.css          home page, join form, quiz list
  avatars.css       avatar sizes and the avatar maker
  editor.css        quiz editor and theme maker
  stage.css         game screens: questions, answers, scoreboard, podium
  effects.css       background effects (snow, confetti and others)
js/
  main.js           start-up: platform connection, "continue your game"
  state.js          shared state and switching screens
  util.js           small helpers (HTML escaping, ids, asset addresses)
  colors.js         contrast maths so text stays readable on any colour
  themes.js         theme presets, effects, applying a theme
  avatars.js        avatar characters, drawing and the avatar maker
  quiz.js           the quiz data model
  sample-quiz.js    the built-in sample quiz and demo player names
  scoring.js        grading answers and points
  media.js          songs: clip settings and playback
  views.js          screen parts shared by host and players
  home.js           home page quiz list and demo buttons
  editor.js         quiz editor
  host.js           running a game on the big screen
  player.js         joining and answering on a phone
img/                sample quiz pictures and the demo tune
dev/                local test tools (not uploaded to the artifact)
```

### The four screens

`index.html` has one `<section>` per screen. `showView()` in `state.js`
shows one and hides the rest.

- **Home** (`#vHome`): join form, avatar maker, demo buttons, and for
  Editors the list of quizzes.
- **Editor** (`#vEdit`): theme maker and question cards.
- **Host** (`#vHost`): the big screen.
- **Player** (`#vPlay`): the phone.

Screens are drawn as HTML strings. Anything that comes from a person or
the database goes through `escapeHtml()` first.

## How a game works

The host owns the game and moves it through these phases:

```
lobby → question → reveal → board → question → … → end → pick
            (or slide instead of question/reveal/board)
```

1. The host saves the game state to `games/<code>`. Players follow it.
2. Each player writes only their own record, `players/<their id>`, with
   their name, avatar and latest answer.
3. The host reads the answers, scores them on reveal, and saves the
   results back into the game.
4. The room channel sends a quick nudge each way ("game changed",
   "I answered") so nobody waits for the next poll. Both sides also poll,
   so a lost nudge only slows things down a little.

Right answers are never in the game record before the reveal (see
`publicQuestion()` in `host.js`), so players can't read them early.
Answer time is measured on the phone from when the question appeared there.

### Scoring

In `scoring.js`. A right answer scores up to 1000 points, losing up to half
for being slow. Questions with several right answers either accept any one
of them (`mode: 'one'`) or need all of them, with partial points
(`mode: 'all'`).

### Demos

Both demos use the same host code with simulated players and no database.
The player demo runs the host hidden behind the phone screen; `host.js`
exports a few `demo…` functions the phone screen calls instead of using the
database.

## Stored data

Stored in the artifact's database. Field names are short and are part of
the saved data: renaming one breaks existing quizzes and games.

**quizzes/<id>**: one quiz. See the comment at the top of `js/quiz.js`.

```js
{ id, title, updated, theme: { name, bg, acc, ink, tiles: [4 colours], fx },
  questions: [
    { text, img, media: { id, start, len, video }, time, mode, options: [{ text, ok }] },
    { kind: 'slide', text, body, img },
  ] }
```

**games/<code>**: the running game, written by the host. See
`gameRecord()` in `js/host.js`.

**players/<user id>**: `{ game, name, av, joined, answer: { qi, picks, ms } }`.

Avatars (`av`) are stored as numbers per part: `{ k, c, h, hc, e, m, x, b }`.
See the top of `js/avatars.js`. The player's own avatar is also kept in the
browser under the key `quizAvatar`.

Pictures and songs are uploaded to the artifact's file storage. A quiz keeps
the upload id; the file is served at `/_blob/<id>`. Built-in files use paths
starting with `img/` instead (see `assetUrl()` in `util.js`).

Who may read and write what is set in the artifact's declared capabilities,
not in this code:

| Path              | Read   | Write                   |
|-------------------|--------|-------------------------|
| quizzes           | Editor | Editor                  |
| games             | Viewer | Editor                  |
| players           | Viewer | Editor                  |
| players/<own id>  | Viewer | Contributor (own only)  |

## Running it locally

```bash
python3 dev/serve.py
```

Then open two tabs:

- http://localhost:8765/?u=host as the host (an Editor)
- http://localhost:8765/?u=p1 as a player

`dev/mock-claude.js` stands in for Claude's database, sign-in and uploads.
Its database lives in the browser's localStorage, so tabs on the same
computer share it. Uploads are saved in `dev/uploads/`. To start over,
clear the site's storage in the browser.

The mock has no room channel, so updates arrive by polling and are a
little slower than on claude.ai.

## Updating the artifact

Ask Claude to update the artifact from this folder. Upload `index.html`,
`css/`, `js/` and `img/`; leave out `dev/` and `README.md` if you like,
since the page doesn't use them. Each update is kept as a version on the
artifact, so an earlier one can be restored.

## Brand

The PinMeTo theme uses the brand colours and Montserrat. The other theme
presets (Christmas, Halloween and so on) break the palette on purpose, so
keep the PinMeTo theme for anything customers see.
