# Launchpad

One calm page that opens Abhi's apps. Static: plain HTML and CSS and one small script, no build step. It is meant to sit at the root of the site that serves the apps, so its links are root-relative.

- [Vision, principles and persona](docs/vision.md)
- [Learning log](docs/learning-log.md)
- [Ideas parking lot](docs/ideas.md)
- [Changelog](CHANGELOG.md)

Run locally: `python3 -m http.server` and open it in a browser. The app links only work on the live site.

## Which apps show

GitHub topics on each public repository decide (`launchpad.js`):

- `launchpad`: the app shows.
- `launchpad-<group>`: in this group, such as `launchpad-languages` or `launchpad-how-things-work`. A new group is added at the end. An app without one goes under "more".
- `in-the-making`: muted, and marked as such. Remove it when the app is ready.

The name is the repository's name, the line under it the repository's description, and the link `/<repository>/`. GitHub's search can take a few minutes to notice a change.

The apps written in `index.html` show even without a tag, in the group they are written in (add `class="making"` and an `<i>in the making</i>` for one that isn't ready). Tagging one of them moves it where its tags say; to take one off the page, remove its line there and its tag.

## The sync dot

The dot after a name is green and filled when the app has a gist token on this device, red and hollow when not: `launchpad.js` looks for `<repository>.gist.token` in the storage the apps share with this page. A new app turns green by keeping its token under that name. The token is sent only to GitHub (see below), and never shown or kept anywhere else.

An app with nothing to save (Raaga, Taala) is listed in `NO_SYNC` in `connect.js`: it has no dot, and isn't on the sync page or in its count. "disconnect all" still sets aside what it keeps in this browser, such as its own theme. Take it out of the list when it starts to sync.

## GitHub sync

The github sync line in settings opens `#sync` (`sync.js`). It connects apps by saving a token under `<repository>.gist.token`, and the app does the rest when it next opens. "disconnect all" moves everything the apps keep in this browser into one entry, `launchpad.away.v1`; connecting again puts it back exactly as it was. The top of `sync.js` explains both.

`connect.js` checks an app's progress here against its gist before connecting, and asks which to keep if they differ. The apps load it too, as `/connect.js`, and call `Connect.check(repository, token)`. A change to it reaches all of them at once.

Every app saves to a private repository instead of a gist: Rasoi, Fairbairn, Varv and the learning apps (Fika, Bora, Fala, Agora, Flux and Circuits), with a token under `<repository>.repo.token` that opens it. A device where Fairbairn or a learning app still has only its gist token counts as connected too, and goes on using the gist until the app is moved there. Such apps are listed in `OWN_REPOSITORY` in `connect.js`: the dot follows that token, "connect all" leaves them out (and isn't shown when no app is left for it), and "connect" beside the name opens the app's own `#sync`. "disconnect all" sets their storage aside like the others', but not what they keep in IndexedDB (rasoi's photos).

`learning.js` is the saving that the learning apps share: progress and a notebook, in the subject's folder of the private repository `learning` in the GitHub account of whoever connects. Fika, Bora, Fala, Agora, Flux and Circuits load it as `/learning.js`, and a new learning app should too; the top of the file says what an app hands over, and Agora's `js/store.js` is the shortest example. A change to it reaches all of them at once, so try it with every one.

A new app fits in if it keeps everything in `localStorage`, under names that start with `<repository>.`, and finds its gist from the token alone.

## Themes

`theme.js` puts `data-theme`, `data-texture` (blackboard, dots or plain), `data-font` (lora or space) and `data-mode` (light or dark) on the page, and `themes.css` has the colors and the typefaces. The theme sets only colors and the typeface only letters, so any two go together. The choice is kept in `launchpad.look.v1` as `{ theme, texture, font, mode, layout }`; until there is one, it is slate, space and dark. An entry without a theme or a mode is from before 0.13.0 and means ocean or light.

`looks.js` has the list of what there is to choose, with names and notes in English and Swedish, and draws the page where you choose. The apps load it too, as `/looks.js`, so a change to it reaches all of them at once.

The sun switches between light and dark. It is at the top right of every screen, here and in the apps: `theme.js` puts it in each page's header, and each app's own `js/theme.js` adds it to whatever `<header class="top">` a screen draws (in Fairbairn, `render` in `js/ui.js`). A tap in an app changes only that app.

## The top of every screen

The same in the launchpad and in every app, after Fairbairn:

- **Home:** the name stays where that app has it, with the gear right beside it, which opens settings. The word "settings" is nowhere else on the page.
- **Every other screen:** at the top right the app's small icon and name, which go home, and then the sun. At the left, the way back (`‹ settings`), only when it leads somewhere other than home, or where you are in a lesson or a quiz. There is no "close". Under it, the page's title in large, unless the page has a heading of its own.

A screen draws only `<header class="top">` with what stands at the left; `js/theme.js` adds the gear, the name and the sun. The icon is the app's drawing in `looks.js`, so without that file only the name shows. In Fairbairn, `back` and `render` in `js/ui.js` do it.

- **Another texture:** its picture or gradient in `themes.css`, faint enough to read on, and its name in `looks.js`. It lies in one piece over the page. `tools/blackboard.py` draws the blackboard's picture. The apps need no change.
- **Another theme:** its light and dark colors in `themes.css`, its strip in `settings.css`, its first and last stripe in `style.css`, and its name in `looks.js`. The apps need no change.
- **Removing one:** take it out of the same places, and say in `GONE` in `looks.js` what takes its place.
- **Another typeface:** its files and its `--title` in `themes.css`, its name in itself in `settings.css`, and its name in `looks.js`.

## Layouts

The home page is a list or, chosen in customize, stripes (a row across the page for each app, down one smooth gradient) or tiles (an icon and a name). It is only for this page, so the apps don't read it. `theme.js` puts `data-layout` on the page, and the end of `style.css` has stripes and tiles. All use the same markup, so everything else on the page works in each.

- **Boxes:** `arrange` in `launchpad.js` gives each its width, so any number of apps fills whole rows.
- **Colors:** tiles has six shades mixed from the theme's own colors, so a new theme has them too; slate has its own. Stripes is one gradient from `--ground` to `--to`, with nothing drawn between the apps, so that no edge cuts through the texture; `--from` is about the color behind the first app, and `style.css` has for each theme.
- **Big screens:** from 700 by 600 pixels the home page spreads out but stays about the size it has on a phone, since bigger felt "like Duplo". Only on a big monitor does its root size grow a little, so sizes there are in rem. On a wide screen (1000 pixels, and wider than high) the list's groups and the stripes' apps stand side by side; on others the groups go two by two and each stripe has its icon beside its text. The end of `style.css` has it all.
- **Icons:** `ICONS` in `looks.js`, by repository, drawn with lines on a 512 square like the apps' `icon.svg`. Add one for a new app; until then stripes and tiles show its first letter. The same drawing is behind the app's home screen, large and faint; the end of `themes.css` says how it looks and which screen is home (`.home` in a new app).

## The settings page

`settings.css` is the look of the settings page here and in every app, which loads it as `/settings.css` after `/themes.css`. A change to it reaches all of them at once. Each app writes its own markup, in this order:

1. `customize`, with the theme in use at the right. It opens a page of its own, which `Looks.show` fills: theme, texture, typeface and, in the launchpad only, layout. In the apps each starts with "same as launchpad".
2. `github sync` (connected or not connected) and `launchpad` (your other apps).
3. What only this app has, each group under a small label.
4. The name and version (release notes), and `sources`, which opens a page of its own.

The page is `<div class="settings">` with a `<header>` (see "The top of every screen"), its title in an `h1.heading`, `.s-label` over a group or `.s-group` for one without a label, and `.s-row` for each row: a `<span>`, with a `<small>` for a note, then `.s-note` at the right. An arrow means that the row opens a page. For a choice, the row is a `role="radio"` with its name in `<b>` and an `<em>in use</em>`; a theme also has `.s-<name>` and an empty `<i>` for its strip, and a typeface has `.s-lora` or `.s-space`. `.s-hint` and `.s-print` are for whole sentences.

## Release notes

The version in settings opens `#versions`: the "What's new for you" part of every entry in `CHANGELOG.md` (`versions.js`). For a release, add an entry and change the version everywhere it appears in `index.html`.

## Last updated

After the dot is the newest moment in the app's own record, `<repository>.progress.v<n>` or `<repository>.data.v<n>`, here or in its gist, whichever is later. If the entries carry `updatedAt`, only that counts; otherwise every date does, except ones still to come. The gist's moment is kept in this browser, so it also shows offline.

It reads "just now", then minutes or hours for the first 6 hours, then "today". From midnight it is "yesterday", up to "3 days ago", then the date. The time comes from the record if the app notes one for everything you do: `updatedAt` on its entries (Fairbairn), `place.at` with other times beside it (Flux, Circuits), or one `changedAt` (Fika, Bora, Agora; a new app can do the same). For a record with only days, it is when the gist last changed, if that was on the same day. Otherwise the page says only the day.

After it, "newer here", "newer in gist" or "new in both": `Connect.newer` in `connect.js` compares what is in the two. Nothing is said when they match.

A new app gets this by using those names. An app with neither shows nothing.

MIT, see [LICENSE](LICENSE). The fonts have their own licences: [Inter](fonts/Inter-OFL.txt), [Lora](fonts/Lora-OFL.txt), [Space Grotesk](fonts/SpaceGrotesk-OFL.txt).
