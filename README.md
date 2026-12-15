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

| Action | iPhone / Touch | Desktop Keyboard |
| :--- | :--- | :--- |
| Walk / One-Stick Drive Camry | Left floating virtual thumbstick (push to drive, release to stop) | `W A S D` or Arrow Keys |
| Context Action / Honk-Yell | Right primary button (`INTERACT` / `REP` / `PREP` / `RETURN` / `HONK / YELL`) | `E` / `Space` |
| Enter / Exit Camry | `DRIVE 🚗` pill (on foot) / `EXIT CAR` secondary button (driving) | `F` |
| Loud Talker (On Foot) | Right secondary button (`YELL 📢`) | `Y` / `Q` |
| Jump / Orbit Camera / Cam Mode | Swipe canvas to orbit • Tap `📷` button to toggle Chase/Iso | `Space` Jump • Drag canvas to orbit • `C` Cam Mode |
| Mission Checklist & Waypoint Beacon | Tap `MISSIONS X/6` pill • Tap any mission to light up sky beacon | `M` |

## Physics & Engine Features

- **`cannon-es` Rigid-Body Physics (`src/physics.js`)**: Separated visual meshes and `phy-bodies` with `SAPBroadphase` + body sleeping for locked 60 FPS on iPhone Safari.
- **4-Wheel `RaycastVehicle` Black Toyota Camry**: Real spring suspension, speed-sensitive steering, rear-wheel slip handbrake drifting, live MPH speedometer/airtime HUD, and a South Blvd stunt ramp.
- **Interactive Physics Props & Loud Talker Impulse**: Shopping carts, traffic cones, seltzer boxes, bourbon coolers, and trash bins can be knocked around or blasted sky-high by James's Loud Talker radial shockwave.
- **Dynamic Chase / Orbit Camera + LocalStorage PB**: Smooth chase cam behind the Camry, touch-drag orbit on foot, ACES filmic tone mapping with procedural sky & clouds, and saved Personal Best times.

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
