# Black holes, detectors and holography

Website for the workshop **Black holes, detectors and holography**
IGAP, Trieste · 8–19 March 2027

Plain HTML + CSS + a little JavaScript: no build step, no frameworks. Optional Google Sheets registration backend (not connected yet).
Open `index.html` in a browser to preview it locally.

## Pages

| File                | Tab              | What's in it |
|---------------------|------------------|--------------|
| `index.html`        | Overview (home)  | Conference title, animated black hole, dates, scientific description, organisers |
| `programme.html`    | Programme        | Announcement placeholder (TBA) |
| `open-problems.html`| Experimental sessions | AI-assisted research experiment, suggested prompt, submission details (TBA) |
| `participants.html` | Participants     | Dynamic participant list (local demo; live registration closed) |
| `registration.html` | Register         | Integrated registration form (local demo; live registration closed) |
| `organisers.html`   | Not in public navigation | Local attendance dashboard preview; no authentication yet |
| `practical.html`    | Practical info   | Venue, guesthouse, map links, directions, buses |
| `social.html`       | Social           | Climbing, social dinner, things nearby, coffee |

Shared files: `style.css` (all the styling), `assets/js/site.js` (menu, animations, countdown),
`assets/js/blackhole.js` (interactive black-hole animation on the Overview), `assets/img/`, `assets/fonts/`.

## Things still to fill in

Placeholders appear on the site **underlined in orange with a dashed line**. To find them all,
search the HTML files for `tbd` (and for comments written in CAPITALS, e.g. `WHEN THE FORM IS READY`).

- [ ] Deploy Google Sheets registration backend, test it, check the privacy notice in registration.html
- [ ] Programme (programme) — add the full programme once finalised
- [ ] Social dinner venue/date (social)
- [ ] Experimental sessions: submission procedure and deadline for the .md files
- [ ] Double-check IGAP address (practical)

## Editing tips

- The **menu** is written at the top of every HTML file (between the `NAVIGATION` comments): if you add or rename a tab, change it in all pages.
- Colours and fonts are defined once at the top of `style.css` (`:root { ... }`).
- The previous example and template are retained (not linked from the current page) in `assets/files/` (`open-problem-template.md`, `example-open-problem.md`).

## Publishing with GitHub Pages

1. Push these files to the repository (the `index.html` must be in the root).
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
3. After a minute the site is live at `https://<username>.github.io/<repository-name>/`.

## Credits

Fonts: Instrument Serif, Inter, JetBrains Mono (SIL Open Font License, self-hosted).
Black hole: ray-traced in the browser with WebGL (Schwarzschild null geodesics, thin accretion disk with Doppler beaming and gravitational redshift).

## Registration preview (no backend yet)

Real registration is deliberately closed. The visible form is disabled outside the explicit demo mode; the demo never transmits information or sends email. Use fictional information only, with email addresses at example.com, example.org or example.net.

For reliable storage shared across pages, serve the directory on a local HTTP origin rather than opening individual file:// pages (localStorage behavior on file URLs varies). From the website directory run `python3 -m http.server 8000`, then open `http://localhost:8000/registration.html` and click **Try local demo**. The dashboard preview is linked from the demo, where you can load sample data, edit test records, export test CSVs or clear all test records. Public-list previews only show names and affiliations for records with opt-in. No private organiser access is simulated; anyone using this browser can see its local test data.

### Next stage: connect Google Sheets

The live adapter is `assets/js/registration-live.js`; its public settings are in `assets/js/registration-config.js` (disabled by default). The Google Apps Script source and deployment instructions are in `google-sheets/Code.gs` and `google-sheets/SETUP.md`. The privately shared Google Sheet replaces the live organiser dashboard, and contains one column per workshop day plus dinner totals. The demo remains isolated from live data. Registrations are moderated: after confirming their email, applicants appear in the sheet as Applied; organisers set them to Accepted or Declined. Accepted participants who opt in are listed automatically; changes/withdrawals are handled by organisers for now. No credentials or live data are included. Follow the setup and launch checks before enabling registration.
