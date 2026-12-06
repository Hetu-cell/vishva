# Vishva — Infinite Particle Experience

A Next.js + Three.js particle-art experience. The uploaded portrait is stored locally at `public/vishva.png` and sampled in the browser into a point cloud.

## Requirements
- Node.js 20.9+ (Node 20 LTS recommended)
- npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000

## Build for production
```bash
npm run build
npm start
```

## Customize
- Replace `public/vishva.png` with another portrait (keep the same filename).
- Edit the final message in `components/ParticleExperience.tsx`.
- Tune `COUNT` to change particle density. For weaker devices, try 7000–10000.
- Change colors in `PALETTE` and the `#fff0ff` / `#ec75df` tint values.

## Notes
- The portrait is processed client-side; it is not uploaded to a server.
- This starter uses a point-cloud portrait, not AI face recognition.
- Audio toggle is currently a visual placeholder; add licensed music/audio files and connect them to the button before publishing.
- Mobile devices may need a lower particle count for smooth performance.
