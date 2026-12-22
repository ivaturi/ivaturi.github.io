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
- `launchpad` and `in-the-making`: it shows in the quieter second list. Remove `in-the-making` when it's ready.

The name is the repository's name, the line under it the repository's description, and the link `/<repository>/`. GitHub's search can take a few minutes to notice a change.

The apps written in `index.html` show even without a tag. Tagging one of them moves it where its tags say; to take one off the page, remove its line there and its tag.

MIT, see [LICENSE](LICENSE). The Inter font has [its own licence](fonts/Inter-OFL.txt).
