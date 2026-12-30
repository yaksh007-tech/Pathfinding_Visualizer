# Pathfinding Visualizer

An interactive web app that visualizes how four classic graph-search algorithms — **Dijkstra**, **A\***, **breadth-first search (BFS)** and **depth-first search (DFS)** — explore a grid and find a route from start to target.

Draw walls, add weighted nodes, or generate a maze, then watch the visited-node expansion animate in order before the final path is drawn. A comparison mode runs all four algorithms on the exact same board so their behaviour can be compared fairly.

## Features

- **Interactive 35 × 21 grid** — drag to draw walls, drag the start/target markers to move them (mouse and touch supported).
- **Weighted nodes** — a Weight tool makes nodes cost 5 to enter instead of 1. Dijkstra and A* account for the cost and route around weights when that is cheaper; BFS and DFS ignore weights, and the UI explains the difference.
- **Four correct algorithm implementations**
  - Dijkstra with a binary-heap priority queue — guarantees the lowest-cost path.
  - A* with a Manhattan-distance heuristic — also optimal, typically visiting far fewer nodes.
  - BFS with a queue — guarantees the fewest steps on an unweighted grid.
  - DFS with a stack — explores depth-first; fast in mazes, not optimal.
- **Animated visualization** — visited nodes expand in exploration order, then the path is drawn step by step, with an adjustable speed control. Starting a new run or editing the board cleanly cancels the current animation.
- **Maze generation** — randomized depth-first (recursive backtracker) perfect maze, so a route between the corner start and target always exists.
- **Random weights, clear path, clear board, reset to defaults.**
- **Stats panel** — nodes visited, path steps, path cost, and measured compute time for every run, plus per-algorithm complexity notes.
- **Comparison mode** — runs all four algorithms instantly on the current board and tabulates visited nodes, path steps, true path cost and compute time, highlighting the lowest cost and fewest visited.
- **Legend and tutorial section** explaining each algorithm, its guarantees and its complexity.
- **Persistence** — the board (walls, weights, markers, algorithm, tool, speed) is saved to `localStorage` and restored on reload.
- **Graceful states** — a walled-off target reports "no path" with the reachable-node count instead of failing silently.
- Responsive light UI with tasteful GSAP entrance/scroll animations that respect `prefers-reduced-motion` and leave content fully visible if the CDN is unavailable.

## Tech stack

- HTML, CSS and vanilla JavaScript — no framework, no build step.
- [GSAP](https://gsap.com/) + ScrollTrigger via cdnjs for entrance/scroll animation.
- Inter and IBM Plex Mono via Google Fonts.
- Zero-dependency Node.js HTTP server (`server.js`) for static hosting — no `npm install` needed.

## Run locally

Requires Node.js 18 or newer.

```bash
node server.js
```

Then open <http://localhost:3000>. Set a different port with `PORT=8080 node server.js`. A health check is available at `GET /health` and returns `{"ok":true}`.

You can also just open `index.html` directly in a browser; everything except the local server works from the file.

## Deploy on Render

This repo includes a `render.yaml` blueprint for a free Node web service named `pathfinding-visualizer`:

1. Push the project to GitHub.
2. In Render, choose **New → Blueprint** and select the repository (or create a Web Service manually with runtime **Node**, build command `echo "No build step required"`, start command `node server.js`).
3. Render provides the `PORT` environment variable automatically; the server binds `0.0.0.0` and answers `/health` for health checks.
4. `autoDeploy: true` redeploys on every push to the connected branch.

Note: free Render services spin down when idle, so the first request after a pause can take a little while.

## Project structure

```
index.html    Page markup: visualizer, comparison table, tutorial
styles.css    Light theme, grid and cell states, responsive layout
app.js        Grid model, Dijkstra/A*/BFS/DFS, maze generation, UI + animation
server.js     Zero-dependency static server with /health endpoint
render.yaml   Render blueprint (free Node web service)
package.json  Project metadata; `npm start` runs node server.js
```

## Author

Built by **Barot Yaksh** (Ahmedabad) — GitHub: <https://github.com/yaksh007-tech>
