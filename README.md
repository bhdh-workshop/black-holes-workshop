# Black holes, detectors and holography

Website for the workshop **Black holes, detectors and holography**
IGAP, Trieste · 8–19 March 2027

Plain HTML + CSS + a little JavaScript: no build step, no frameworks, no external services.
Open `index.html` in a browser to preview it locally.

## Pages

| File                | Tab              | What's in it |
|---------------------|------------------|--------------|
| `index.html`        | (home)           | Title, dates, live black hole, buttons. Keep it minimal. |
| `overview.html`     | Overview         | Scientific idea, themes, format, organisers |
| `programme.html`    | Programme        | Two-week calendar + typical day (tentative) |
| `open-problems.html`| Open problems    | The open-problems sessions idea + a simulated example AI conversation |
| `speakers.html`     | Speakers         | Placeholder cards → replace with real speakers |
| `registration.html` | Register         | What the form asks, link to the form (once ready) |
| `practical.html`    | Practical info   | Venue, guesthouse, map, directions, buses |
| `social.html`       | Social           | Climbing, social dinner, things nearby, coffee |

Shared files: `style.css` (all the styling), `assets/js/site.js` (menu, animations, countdown),
`assets/js/blackhole.js` (the live black hole on the home page), `assets/img/`, `assets/fonts/`.

## Things still to fill in

Placeholders appear on the site **underlined in orange with a dashed line**. To find them all,
search the HTML files for `tbd` (and for comments written in CAPITALS, e.g. `WHEN THE FORM IS READY`).

- [ ] Contact email (footer of every page)
- [ ] Registration form link + deadline (registration)
- [ ] Speakers (speakers) — instructions are in a comment at the top of the list
- [ ] Timetable (programme) — the calendar is tentative
- [ ] Social dinner venue/date (social)
- [ ] Open problems: details (deadline, where to send the .md files) once the idea is settled
- [ ] Double-check IGAP address (practical)
- [ ] After going online: put the full URL of `assets/img/og-image.jpg` in the `og:image` line of each page (for nice link previews)

## Editing tips

- The **menu** is written at the top of every HTML file (between the `NAVIGATION` comments): if you add or rename a tab, change it in all pages.
- The **footer** is at the bottom of every page (between the `FOOTER` comments).
- Colours and fonts are defined once at the top of `style.css` (`:root { ... }`).
- The downloadable Markdown files of the open-problems page are in `assets/files/` (`open-problem-template.md`, `example-open-problem.md`).

## Publishing with GitHub Pages

1. Push these files to the repository (the `index.html` must be in the root).
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
3. After a minute the site is live at `https://<username>.github.io/<repository-name>/`.

## Credits

Fonts: Instrument Serif, Inter, JetBrains Mono (SIL Open Font License, self-hosted).
Black hole: ray-traced in the browser with WebGL (Schwarzschild null geodesics, thin accretion disk with Doppler beaming and gravitational redshift).
