# Spot It!

A browser matching game in the portfolio’s Game Design section at `../../#game-design`.

Cards use 40 inline SVG illustrations, with exactly one object shared with the table card. Easy and Normal have 10 items per card; I’m Crazy has 20. Easy defaults to the gentler 6.5-second AI, Normal preserves the original 4.5-second pace, and Crazy defaults to 2.8 seconds. Pace can still be adjusted independently. The host’s difficulty applies to everyone in a multiplayer room and survives rematches. Crazy’s menu title uses a skull and red dripping lettering. Drag the match onto its twin or select both using touch, mouse or keyboard. The first player to 20 points wins. A 1.7-second card-matching intro leads to a simple start menu with solo play, 2–6-player rooms, pace selection and help. Skip or Escape dismisses the intro; reduced-motion visitors and room invites bypass it. The intro runs once per tab session. Returning to the menu pauses a solo match and offers Resume game; leaving an online room returns to the menu.

Solo play has three AI speeds and works locally. Pause and Escape suspend the solo match. The Canvas background samples the actual SVG object outlines into floating particles and refreshes its objects on each deal. Motion can be paused and respects reduced-motion preferences. The optional best-win record stays in browser local storage.

Sound effects use rounded mallet and glass tones, brushed-air card movements and a short harmonic win flourish. The speaker button toggles sound and remembers the choice on this device. Audio starts only after an interaction, fades when muted and stops in background tabs. The effects use no downloaded audio. PvP cues follow confirmed server transitions; repeated updates, player previews and restored rounds stay quiet. `sound.js` generates the effects with Web Audio and leaves gameplay usable if audio is unavailable.

The separate ♫ music button loads a visible YouTube player for HOME’s “Resonance” (Electronic Gems upload) only when requested. Press Play in the player; volume defaults to 15%, and the track loops. The button closes the player and stops playback. Music pauses with solo pause, match completion and hidden tabs; game start/resume continues music that was playing. Sound-effect mute remains independent. Streaming requires YouTube access and may include platform restrictions or ads; the listening link remains available if embedding fails. No recording is bundled or rehosted.

`node tests/spot-it-music.cjs` checks opt-in loading, track/loop configuration, volume, independent sound effects, pause/resume, hidden-tab behavior, mobile layout, stop/reopen and player-error fallback using a mocked YouTube player. It does not verify external streaming availability.

`node tests/spot-it-sound.cjs` checks solo cues, mute persistence, keyboard controls, background suspension, mobile layout, mocked PvP transitions and audio fallback. It also renders all ten cues offline, checking output levels and decaying tails; review WAVs and a level report are saved under ignored `qa/spot-it-sound/`. These checks do not assess subjective sound quality on every speaker or device.

## PvP test mode · 2–6 players

On the hosted site, choose **PvP**, enter a name and select **Create link**. Copy the room link and send it to up to five friends. They can open the link directly, or choose **PvP**, enter a name, paste the invite link and select **Join**. Everyone selects **Ready**, then the host selects **Start match**. The host can begin with any group of 2–6 players. The roster shows everyone’s scores and ready status; select a player to preview their card. The server coordinates rounds and awards one point to the first correct guess it receives. Everyone can request a rematch, then the host starts again. Leaving returns to the start menu; disconnecting pauses the online match until the player reconnects.

The frontend connects to `https://spot-it-pvp.josephsanjari1996.workers.dev`; implementation and deployment notes are in `../../workers/spot-it-pvp/`. Names and game state are sent to that service. Rooms expire after two hours. Private session tokens stay in browser local storage so a refresh can recover the original seat, and are never put in invite links. Separate players need separate browser profiles or devices; another tab in the same profile recovers the same saved seat.

Run `node tests/spot-it.cjs` from the repository root for the portfolio entry and solo rules/controls. Run `node tests/spot-it-pvp.cjs` for six-player browser checks against the actual room service. Set `BASE_URL` to test the published portfolio; default checks start a temporary HTTP preview server.

`node tests/spot-it-menu.cjs` checks intro completion/skipping, reduced motion, menu/keyboard navigation, pause/resume, pace, mobile layouts, and direct room invitations without production room writes.

`node tests/spot-it-difficulty.cjs` checks all three modes, card sizes, matching, the Crazy treatment and mobile layouts. Set `GAME_URL` to test the hosted game. Add `GAME_DIFFICULTY=crazy` to the PvP browser command for a 20-item multiplayer run.

## Room voice chat

Enable voice once in a PvP room and allow microphone access, then hold **C** to talk. Release C to stop. On touchscreens hold the Talk button. Voice is opt-in; enabling it alone never transmits. Leaving, losing the connection, switching tabs or losing window focus stops transmission. Disable voice stops the microphone and playback. Player names appear beside incoming speech.

Mono speech travels through the existing authenticated room WebSocket and Cloudflare room host, without STUN/TURN, external voice providers or stored recordings. The host relays bounded 80 ms, 16 kHz PCM packets to the other connected room members with an independent rate budget. Voice requires HTTPS (or localhost), a supported browser and microphone permission. Existing room privacy and two-hour expiration apply.

`node tests/spot-it-voice.cjs` uses Chromium's simulated microphone to check the real capture worklet, push-to-talk, playback, focus/typing protection, permission failures and cleanup. `node --test workers/spot-it-pvp/voice.test.mjs` checks relay authentication, payload bounds and throttling using socket adapters; live browser checks cover the hosted runtime.

`node tests/spot-it-voice-live.cjs` exercises bidirectional simulated-microphone audio through the deployed room runtime, no echo, cross-room isolation, release-to-stop, mobile hold, blur safety, reconnect and leaving. Override `BASE_URL` to target another compatible deployment.

The main menu includes a Hall of Shame card featuring Alison’s “Cheater of the Month” roast scoreboard. Selecting the poster opens the full-size image. Its statistics are explicitly fictional and do not represent anti-cheat findings. The card stays in the menu while a match is running.

## Fair play review

Online rooms use server-side activity monitoring. **Speed never causes an automatic stop**: lucky streaks and consistently fast players keep their points. Timing is recorded for later review only. A window of 12 first answers (including mistakes) can produce an audit-only timing summary when at least 10 are correct within 120 ms; that summary never triggers an alarm or appears as a public accusation. These thresholds are unvalidated observations, not cheating probabilities.

Control messages above the existing rate limit are dropped. One burst of 40 control messages in a one-second window is tolerated; an automatic traffic safeguard requires two such bursts from the same player separated by at least three seconds within 30 seconds. This reduces sensitivity to one-time batching. Voice has a separate rate budget. This is not a calibrated bot detector, and sustained network batching can still trigger a precautionary stop. It does not detect installed software, screen readers, extensions or screen capture.
Every client receives a named warning and one alarm cue (subject to sound mute and browser audio permission). Fast answers score normally. A traffic stop freezes subsequent scoring. Scoring stays frozen through reconnects until the host reviews and resumes with all players connected. Names come from the server-authenticated session and render as text. Alerts are precautions, not cheating verdicts. Normal wrong guesses, a single fast answer, opening a second tab or losing focus are not cheating triggers.

Cards are withheld during waiting and countdown; new boards are generated at the start of later rounds. Reconnect/resume rounds with previously visible cards are excluded from timing checks. Only the server timestamps rounds and claims.

The SQLite `monitor_events` table retains the latest 1,000 claim/timing-pattern/traffic-burst/review/resume records per room, including player name, seat, server timing and reason. Records survive the two-hour room expiry and are deleted seven days after it, via the existing Durable Object alarm. Tokens and audio are excluded. This creates evidence for future investigations; it does not recover old matches.

`node --test workers/spot-it-pvp/monitor.test.mjs` verifies timing behavior, flooding, score freeze, host-only recovery, state persistence and SQLite retention with host adapters. `node tests/spot-it-monitor.cjs` runs the local frontend against the isolated Cloudflare backend, deliberately triggers a request burst and verifies both players' warnings, audio cue deduplication, escaped names, reconnect persistence and host resume. Set `BASE_URL` and `PVP_API_URL` to target the published game. The six-player regression uses human-scale delays for ordinary play.

Existing reviews created by the former speed-only or single-burst rules are released on the next authenticated connection/message, with the policy change recorded in the audit.
