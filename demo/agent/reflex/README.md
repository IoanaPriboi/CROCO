# CROCO Reflex

Experimental reaction-time playground, separate from the main CROCO app. A signal appears at an unpredictable moment and the player responds with any key. A session has 10 signals, with a delay of 1.5 to 4 s before each one. A response after 2 s counts as a miss, and a response under 100 ms counts as anticipation. The page gives spoken guidance and works from the keyboard alone. Results stay in the browser until you export them as a JSON file.

Reflex is not part of the calibrated protocol and it has not been validated. Its sessions are descriptive only.

## Run it

Reflex reuses the packages already installed for the web app, so it needs no extra install. From the repository root:

```powershell
cd web
npm.cmd ci
npx.cmd vite --config ../demo/agent/reflex/vite.config.mjs
```

The page opens at http://localhost:5199/. Add `?mute` to the address to turn off the voice. Use it only for automated checks.

## Files

- `reflex.tsx`: the whole game (React).
- `index.html`: page entry.
- `vite.config.mjs`: standalone dev server that points React at `web/node_modules`.

Agent and bot sessions recorded on Reflex are in `demo/agent/nonhuman/reflex/` on the `data/nonhuman` branch.
