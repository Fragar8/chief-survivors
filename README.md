# Chief Survivors

Top-down survival game inspired by Halo and Vampire Survivors, built with **Phaser 3**, **TypeScript**, and **Vite**.

## Features
- Infinite procedural sci-fi deck map with visor HUD and Motion Tracker radar
- 6 active weapons with Lv 5 Evolutions, 8 passives, walk-over crates, pickups, and Brute supply chests
- 12-minute survival countdown ending with a boss-phase purge event
- Procedural Web Audio synthesizer and sci-fi particle effects
- Auto IT / EN localization based on browser language
- Responsive desktop & mobile controls

## Controls
- **Desktop:** `WASD` / Arrow keys to move, `1` / `2` / `3` or click to pick upgrades, `M` to toggle audio, `R` to restart
- **Mobile:** Drag anywhere on screen (floating virtual joystick) to move, tap cards/buttons for upgrades, audio, and fullscreen

## Development
```bash
npm install
npm run dev
npm run build
```

## GitHub Pages
The repository includes `.github/workflows/deploy-pages.yml` and Vite `base: './'` so pushing to `main` automatically builds and publishes `dist/` to GitHub Pages (enable **Settings → Pages → Source: GitHub Actions**).
