# Slide Wood

**Live app:** https://peterkuo.github.io/slide-wood/
**Public directory:** https://peterkuo.github.io/webApps/
**Source:** https://github.com/peterkuo/slide-wood

Slide Wood is a calm, minimal wooden 6×6 sliding block puzzle (Rush Hour). Slide the horizontal and vertical blocks along their grooves so the terracotta block can glide out through the right notch.

## Features

- **BFS-verified puzzles:** Every board is mined with a reverse BFS deep-state search and verified by an exact forward breadth-first search (BFS) solver under the classic piece-move metric, so every puzzle is guaranteed solvable with an exact **Par** move count.
- **Daily 3 & Endless:** Three deterministic daily puzzles shared worldwide (`YYYY-MM-DD`), plus endless Easy, Medium, and Hard levels.
- **Unlimited Undo & Safe Reset:** Every move can be undone; even Reset pushes a snapshot onto the undo stack so an accidental reset is reversible.
- **Live Optimal Hint:** Computes the exact shortest next step from your current board position.
- **Shareable Puzzle Links:** Share any board via compact `#p=...` URL fragments (strictly validated on load).
- **Tactile & Accessible:** Smooth pointer dragging with real-time collision clamping and subtle end-stop feedback, optional Web Audio wood tap sound (inside Help), full keyboard support (Arrow keys, `Z`, `R`, `H`, `N`, `?`, `Esc`), reduced-motion support, and 18 languages including RTL Arabic.
- **Offline-first & Portable:** Works completely offline after the first load, with zero external runtime CDNs. Download a self-contained single-file `offline.html` from Help or press `Ctrl+S` / `⌘S`.

## Platforms & Install

- **iPhone / iPad (Safari):** Open the live URL, tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** Open the **⋮** menu, choose **Install** or **Add to Home screen**, and follow the prompts.
- **Desktop:** Works directly with mouse, touch, or keyboard.

Installed home-screen copies update only when you tap **Check for updates and install** in Help. Browser visits check automatically. Downloaded HTML files never update themselves.

## Privacy & Analytics

- All puzzle progress, best move counts, preferences, and undo history stay locally in your browser's `localStorage`. No account, server, or upload is required.
- Only online page views of the canonical GitHub Pages URL (`https://peterkuo.github.io/slide-wood/`) are counted via GoatCounter (`https://taione.goatcounter.com/count`) without URL parameters, hashes, or gameplay data. Local previews, tests, installed offline sessions, and downloaded HTML files are excluded.

## Development Commands

```bash
node tools/icons.mjs           # Regenerate PNG icons (180, 192, 512)
node tools/offline.mjs         # Build single-file offline.html
node tools/prepare-preview.mjs # Prepare preview version and offline.html
node tools/preview.mjs         # Start local preview server (add --lan for phone testing)
node --test tools/verify.mjs   # Run automated unit and integrity checks
node tools/smoke.mjs           # Run Playwright headless browser smoke checks
```

## Limitations

- Puzzles with extremely deep optimal paths are capped in the in-browser BFS hint search so the interface stays responsive.
- Real-device testing on iOS Safari and Android Chrome is tracked in `docs/HANDOFF.md`.

## Author & License

I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

Licensed under the [MIT License](LICENSE) © 2026 TaiOne.
