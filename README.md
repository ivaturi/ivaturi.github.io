# Launchpad

One calm page that opens Abhi's apps. Static: plain HTML and CSS, no script, no build step. It is meant to sit at the root of the site that serves the apps, so its links are root-relative.

- [Vision, principles and persona](docs/vision.md)
- [Learning log](docs/learning-log.md)
- [Ideas parking lot](docs/ideas.md)
- [Changelog](CHANGELOG.md)

Run locally: `python3 -m http.server` and open it in a browser. The app links only work on the live site.

To add an app, add one line to a list in `index.html`: the first is for apps that are ready, the second for those in the making.

MIT, see [LICENSE](LICENSE). The Inter font has [its own licence](fonts/Inter-OFL.txt).
