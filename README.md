# James Selph Simulator

**Play Live:** https://colinstephens93.github.io/JamesSelphSimulator/

A lightweight, low-poly 3D open-world mini-sandbox web game set in **Springfield, VA**, built with **Three.js + Vanilla JS + Vite** for locked 60 FPS gameplay on **iPhone Safari (Landscape)** and desktop browsers.

100% procedural Three.js geometry and synthesized Web Audio API sound effects — zero external model, texture, or audio URLs required.

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL on desktop, or open the `--host` LAN URL on your iPhone in Safari (Landscape mode).

## Production Build

```bash
npm run build
npm run preview
```

## Controls

| Action | iPhone / Touch (Landscape) | Desktop Keyboard |
| :--- | :--- | :--- |
| Walk / Steer Camry | Left floating virtual thumbstick | `W A S D` or Arrow Keys |
| Context Action / Gas | Right primary button (`INTERACT` / `GAS` / `REP` / `PREP` / `RETURN`) | `E` / `Space` (or `W` in Camry) |
| Drive / Exit Camry | `DRIVE` / `EXIT` pill button | `F` |
| Loud Talker / Brake-Drift | Right secondary button (`YELL` on foot / `BRAKE / REV` in Camry) | `Y` / `Q` (on foot), `S` / `Space` (in Camry) |
| Collapse Mission Checklist | Tap checklist header | `M` |

## Optional Custom Reaction Portraits

Drop any of the following JPGs into `public/portraits/` to automatically replace the built-in SVG HUD portraits:

- `public/portraits/idle.jpg`
- `public/portraits/scheming.jpg`
- `public/portraits/tired.jpg`
- `public/portraits/victory.jpg`

## The 6 Springfield Missions

1. **Costco Buy-and-Return Arbitrage** — Hoist a Bulk Meat Pack and Seltzer Tower and walk 15 feet to Returns for an instant profit glitch.
2. **Capital Tater Society Mod Duty (VA ABC)** — Moderate 3 bourbon group dilemmas featuring Blanton's and Rare Character, then grab the golden allocated bottle.
3. **Rover Dog-Walking Overextension** — Overcommit to 4 leashed dogs at once around the Lake Accotink loop (tap `YELL` to herd the pack).
4. **Actually Hit Calves** — Resist the bench presses at The Gym and mash 10 reps on the spotlighted Seated Calf Raise Machine (+8% calf thickness per rep).
5. **Sunday Meal Prep** — Stack 8 identical Tupperware containers of Costco meat, rice, and broccoli in the Home Base kitchen.
6. **Lock In the Bachelor Party** — Chat with Fal, loudly reject `$600` Mexico City flights, and lock in San Diego or Deep Creek, MD.
