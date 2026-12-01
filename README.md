# Joe Sanjari — portfolio and CV

Static GitHub Pages portfolio with Contact, Work and CV sections. No build tools or external fonts are required in the browser. Navigation and PDF downloads work without JavaScript.

- `index.html` — profile, projects and full CV
- `cv.pdf` — current one-page general CV: Python & AI Software Developer
- `cv-data.json` — shared CV content for the page, print source and plain-text version
- `cv.html`, `cv-print.css`, `cv.txt` — generated print source, print styling and plain-text CV
- `site-config.js` — public project links and assistant service configuration
- `styles.css` — responsive dark visual design and print styling
- `app.js` — navigation highlighting and assistant project actions
- `gaby.js` — optional assistant with local answers and an external AI fallback
- `samples/` — project case studies and retained source examples

## Update content

Edit `cv-data.json` or `site-config.js`, then run `python build.py` (requires Python 3 and Node.js). This generates `index.html`, `cv.html` and `cv.txt`. Profile introduction and strengths live in `site-config.js`. Keep the assistant's factual replies in `gaby.js` aligned when updating professional positioning.

Regenerate `cv.pdf` from `cv.html` with Chromium, using its print CSS and no browser headers/footers:

```sh
chromium --headless --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$PWD/cv.pdf" "file://$PWD/cv.html"
```

Check the PDF page count, readable layout and extracted text before publishing. The current general CV fits one A4 page at 10-point body text. Publish generated files alongside their sources; the page and PDF must contain the same CV content.

## General professional profile — November 2026

The card now presents Python development and AI/ML systems alongside practical problem solving and technical communication. The introduction, strengths, selected-project order, CV and assistant share this positioning. Employer-specific application CVs remain separate. Existing employment dates, education, languages and certifications are retained; project claims distinguish independent work, team contributions and research validation.

## Local preview

Run `python -m http.server 8080 --directory .` and visit http://localhost:8080. GitHub Pages publishes the repository through the existing deployment workflow.

## Assistant

Common questions are answered locally. Other questions may be sent to the existing service configured in `WORKER_URL`; this is disclosed inside the assistant. No chat history is saved by this page. Service failures produce a useful local fallback. The assistant does not promise availability or invent qualifications.

## Verification

`tests/browser.cjs` checks navigation, CV content, the actual PDF download, project links, no-JavaScript access, assistant keyboard behavior, failure handling and responsive overflow. Set `PLAYWRIGHT_MODULE` to an installed Playwright module and `BASE_URL` to the preview or deployed site. Browser screenshots and reports are kept locally under `qa/`.

## VESPER PCR laboratory

The first selected Work card opens the functioning laboratory at `samples/pcr/`, using the same project-card style as the other selected work. The app is served directly by GitHub Pages and needs no login, backend or API key. Its DNA import guide explains supported formats and the limits of simulated results. Cooper can operate the simulation from typed tasks and explain completed runs through the existing Cloudflare-hosted AI service. Task messages and anonymous lab state are sent only on request; DNA and imported specimen names remain local. The existing private PCR Site retains its original access configuration.

The importer accepts real reference or sample-derived DNA that has already been sequenced: one FASTA record or raw A/C/G/T/N sequence, 20–20,000 bases, with user-supplied primers. It does not sequence physical DNA, process raw reads or provide clinically validated analysis. `samples/pcr/README.md` records the public NCBI reference fixture and provenance.

`node samples/pcr/tests/engine.test.cjs` runs the 13 engine regressions; `node samples/pcr/tests/reference-import.test.cjs` checks the real-reference fixture. `node tests/pcr.cjs` verifies the Work link, assistant answer, actual FASTA file upload, completed JSON export, contaminated control and responsive layout. The same browser test can target the public deployment through `BASE_URL`.

## Intro, waves and project films

The root page shows a 6.5-second welcome once per browser session. Its startup is embedded before the main content, so slow-loading scripts cannot make the page flash before the intro. The four discipline cards cover AI/ML, game design, software and visual storytelling. They appear one by one, 850 ms apart, using the existing project film posters and Space Duel art. Skip intro and Escape dismiss it immediately; Replay intro is available in the footer. Hash links such as `#cv` and `#films`, reduced-motion visitors and JavaScript-disabled visits bypass it.

`waves.js` extends the local Nix field (`codex-ui/codexUI.html`) into neural-network, orbital, code-bracket and film-frame particles over a flowing mesh. Native WebGL animates up to 6,146 points and a batched line grid at the browser’s refresh rate. It adapts resolution when frame pacing slows and selects a lower-cost Canvas 2D field for large software-rendered viewports or unavailable WebGL. GPU context restoration, reduced-motion changes, pause/resume and background-tab suspension are supported. No framework, additional video playback, audio or external service is needed for this effect. The animation is a short welcome, not a simulated loading requirement; content and navigation remain independent of it.

`films.json` supplies the Project Films content. Native video players use `preload="none"`, inline playback, original audio and no autoplay. Starting another film pauses the previous one. The MP4 files in `media/` are losslessly remuxed with fast-start metadata for web playback; JPG files are extracted preview frames. All films also have a direct download and a text summary.

## Game Design portfolio

`site-config.js` includes Space Ship Duel under `group: "games"`. `build.py` places game projects in an always-visible Game Design subsection inside Work, separate from the general project grid. The case study at `samples/space-duel/` explains the gameplay loop, visual direction, implementation and validation. Five optimized WebP screenshots under `media/space-duel/` come from the game's actual Pygame render captures. The source repository is private, and its link is labeled accordingly. Gaby answers questions about the game locally and links to the case study. The professional CV and PDF remain driven by the existing CV data.

## Motion verification

`tests/motion.cjs` checks changing field pixels, paused RAF, replay/skip/automatic intro completion, focus restoration, reduced-motion changes, GPU context restoration and the no-WebGL fallback. It records observed browser frame pacing in the ignored `qa/motion-report.json`; this is a local browser measurement, not a guarantee for every device. `tests/intro-first-paint.cjs` covers deferred-script delays and intro-first rendering. Canvas snapshots explicitly draw before readback so WebGL does not need to preserve its drawing buffer every frame.

## Spot It browser game

Game Design includes a direct Play Spot It link to `samples/spot-it/` and an actual gameplay preview. The standalone game has 40 illustrated objects, 10 or 20 objects per card, exactly one shared match, three AI speeds, touch/drag/keyboard controls and object-shaped particles. A short, skippable card-matching intro leads to a start menu with solo play, friends, pace selection and help; paused solo matches can be resumed from that menu. The PvP control creates named 2–6 player online rooms with shareable invite links and a paste-to-join field; `workers/spot-it-pvp/` contains the Cloudflare WebSocket room service. Rooms expire after two hours. `node tests/spot-it-pvp.cjs` checks six-browser play against the hosted service. `site-config.js` and `build.py` generate the portfolio feature; Gaby answers Spot It and game-design questions locally. Run `node tests/spot-it.cjs` to check the portfolio integration and game behavior.
