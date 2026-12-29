"use strict";

/* ============================================================
   Pathfinding Visualizer
   Grid model: cells are indexed 0..ROWS*COLS-1 (index = row*COLS+col).
   Walls and weighted nodes are Sets of indexes. Entering a normal
   node costs 1; entering a weighted node costs WEIGHT_COST.
   Movement is 4-directional.
   ============================================================ */

const ROWS = 21;
const COLS = 35;
const WEIGHT_COST = 5;
const STORAGE_KEY = "pathfinding-visualizer-v1";
const DEFAULT_START = 10 * COLS + 5;
const DEFAULT_TARGET = 10 * COLS + 29;

const ALGORITHMS = {
  dijkstra: {
    name: "Dijkstra",
    weighted: true,
    optimal: "Yes — lowest cost",
    complexity: "O((V + E) log V)",
    description:
      "Expands the cheapest known node first (priority queue). Explores in all directions, respects weighted nodes, and guarantees the lowest-cost path.",
  },
  astar: {
    name: "A* search",
    weighted: true,
    optimal: "Yes — lowest cost",
    complexity: "O((V + E) log V)",
    description:
      "Dijkstra guided by a Manhattan-distance heuristic toward the target. Usually visits far fewer nodes while still guaranteeing the lowest-cost path.",
  },
  bfs: {
    name: "Breadth-first search",
    weighted: false,
    optimal: "Fewest steps only",
    complexity: "O(V + E)",
    description:
      "Explores level by level with a queue. Finds the path with the fewest steps, but ignores weighted nodes, so it may not be the cheapest route.",
  },
  dfs: {
    name: "Depth-first search",
    weighted: false,
    optimal: "No",
    complexity: "O(V + E)",
    description:
      "Follows one route as deep as possible with a stack, backtracking at dead ends. Fast to reach the target in a maze, but the path is rarely the shortest.",
  },
};

/* ---------------- Pure algorithm core (also testable in Node) ---------------- */

function neighborsOf(index, rows, cols) {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const result = [];
  if (row > 0) result.push(index - cols); // up
  if (col < cols - 1) result.push(index + 1); // right
  if (row < rows - 1) result.push(index + cols); // down
  if (col > 0) result.push(index - 1); // left
  return result;
}

function manhattan(a, b, cols) {
  return (
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) +
    Math.abs((a % cols) - (b % cols))
  );
}

/* Binary min-heap keyed by priority; ties broken by insertion order. */
class MinHeap {
  constructor() {
    this.items = [];
    this.counter = 0;
  }
  get size() {
    return this.items.length;
  }
  push(index, priority) {
    const items = this.items;
    items.push({ index, priority, order: this.counter++ });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!MinHeap.less(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && MinHeap.less(items[left], items[smallest])) smallest = left;
        if (right < items.length && MinHeap.less(items[right], items[smallest])) smallest = right;
        if (smallest === i) break;
        [items[i], items[smallest]] = [items[smallest], items[i]];
        i = smallest;
      }
    }
    return top;
  }
  static less(a, b) {
    return a.priority < b.priority || (a.priority === b.priority && a.order < b.order);
  }
}

function reconstructPath(prev, start, target) {
  if (target !== start && !prev.has(target)) return [];
  const path = [target];
  let current = target;
  while (current !== start) {
    current = prev.get(current);
    if (current === undefined) return [];
    path.push(current);
  }
  return path.reverse();
}

function pathCost(path, weights) {
  let cost = 0;
  for (let i = 1; i < path.length; i++) {
    cost += weights.has(path[i]) ? WEIGHT_COST : 1;
  }
  return cost;
}

/**
 * Run one algorithm.
 * options: { rows, cols, walls:Set, weights:Set, start, target, algorithm }
 * returns: { visited:number[] (exploration order), path:number[], cost, found }
 */
function findPath({ rows, cols, walls, weights, start, target, algorithm }) {
  const enterCost = (index) => (weights.has(index) ? WEIGHT_COST : 1);
  const visited = [];
  const prev = new Map();

  if (start === target) {
    return { visited: [start], path: [start], cost: 0, found: true };
  }

  if (algorithm === "dijkstra" || algorithm === "astar") {
    const useHeuristic = algorithm === "astar";
    const dist = new Map([[start, 0]]);
    const settled = new Set();
    const heap = new MinHeap();
    heap.push(start, useHeuristic ? manhattan(start, target, cols) : 0);

    while (heap.size > 0) {
      const { index: current } = heap.pop();
      if (settled.has(current)) continue; // stale heap entry
      settled.add(current);
      visited.push(current);
      if (current === target) break;

      const currentDist = dist.get(current);
      for (const next of neighborsOf(current, rows, cols)) {
        if (walls.has(next) || settled.has(next)) continue;
        const tentative = currentDist + enterCost(next);
        if (tentative < (dist.has(next) ? dist.get(next) : Infinity)) {
          dist.set(next, tentative);
          prev.set(next, current);
          const priority = useHeuristic ? tentative + manhattan(next, target, cols) : tentative;
          heap.push(next, priority);
        }
      }
    }
  } else if (algorithm === "bfs") {
    const seen = new Set([start]);
    const queue = [start];
    let head = 0;
    while (head < queue.length) {
      const current = queue[head++];
      visited.push(current);
      if (current === target) break;
      for (const next of neighborsOf(current, rows, cols)) {
        if (walls.has(next) || seen.has(next)) continue;
        seen.add(next);
        prev.set(next, current);
        queue.push(next);
      }
    }
  } else if (algorithm === "dfs") {
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length > 0) {
      const current = stack.pop();
      visited.push(current);
      if (current === target) break;
      const neighbors = neighborsOf(current, rows, cols);
      // Push in reverse so exploration prefers up, right, down, left.
      for (let i = neighbors.length - 1; i >= 0; i--) {
        const next = neighbors[i];
        if (walls.has(next) || seen.has(next)) continue;
        seen.add(next);
        prev.set(next, current);
        stack.push(next);
      }
    }
  } else {
    throw new Error("Unknown algorithm: " + algorithm);
  }

  const path = reconstructPath(prev, start, target);
  return { visited, path, cost: pathCost(path, weights), found: path.length > 0 };
}

/**
 * Randomized depth-first (recursive backtracker) maze.
 * Carves a perfect maze on the odd-coordinate cells, so a path
 * between any two carved cells always exists.
 * Returns a Set of wall indexes.
 */
function generateMazeWalls(rows, cols, random = Math.random) {
  const walls = new Set();
  for (let i = 0; i < rows * cols; i++) walls.add(i);

  const carve = (row, col) => walls.delete(row * cols + col);
  const visitedCells = new Set();
  const stack = [[1, 1]];
  carve(1, 1);
  visitedCells.add(1 * cols + 1);

  const directions = [
    [-2, 0],
    [0, 2],
    [2, 0],
    [0, -2],
  ];

  while (stack.length > 0) {
    const [row, col] = stack[stack.length - 1];
    const options = directions
      .map(([dr, dc]) => [row + dr, col + dc])
      .filter(
        ([r, c]) =>
          r > 0 && r < rows - 1 && c > 0 && c < cols - 1 && !visitedCells.has(r * cols + c)
      );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nextRow, nextCol] = options[Math.floor(random() * options.length)];
    carve((row + nextRow) / 2, (col + nextCol) / 2); // knock down the wall between
    carve(nextRow, nextCol);
    visitedCells.add(nextRow * cols + nextCol);
    stack.push([nextRow, nextCol]);
  }
  return walls;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ROWS, COLS, WEIGHT_COST, ALGORITHMS, findPath, generateMazeWalls, neighborsOf, manhattan };
}

/* ---------------- Browser UI ---------------- */

if (typeof document !== "undefined") {
  initVisualizer();
}

function initVisualizer() {
  const gridEl = document.getElementById("grid");
  if (!gridEl) return;

  const els = {
    algoSelect: document.getElementById("algoSelect"),
    algoDescription: document.getElementById("algoDescription"),
    complexityNote: document.getElementById("complexityNote"),
    speedRange: document.getElementById("speedRange"),
    speedValue: document.getElementById("speedValue"),
    visualizeBtn: document.getElementById("visualizeBtn"),
    mazeBtn: document.getElementById("mazeBtn"),
    randomWeightsBtn: document.getElementById("randomWeightsBtn"),
    clearPathBtn: document.getElementById("clearPathBtn"),
    clearBoardBtn: document.getElementById("clearBoardBtn"),
    resetBtn: document.getElementById("resetBtn"),
    statVisited: document.getElementById("statVisited"),
    statPath: document.getElementById("statPath"),
    statCost: document.getElementById("statCost"),
    statTime: document.getElementById("statTime"),
    statusText: document.getElementById("statusText"),
    gridMeta: document.getElementById("gridMeta"),
    compareBtn: document.getElementById("compareBtn"),
    compareBody: document.getElementById("compareBody"),
    compareNote: document.getElementById("compareNote"),
    toolButtons: Array.from(document.querySelectorAll("[data-tool]")),
    year: document.getElementById("year"),
  };

  const state = {
    walls: new Set(),
    weights: new Set(),
    start: DEFAULT_START,
    target: DEFAULT_TARGET,
    algorithm: "dijkstra",
    tool: "wall",
    speed: 55,
    visitedShown: new Set(),
    pathShown: new Set(),
    animating: false,
  };
  let animationToken = 0;
  let saveTimer = null;

  /* ----- persistence ----- */
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            walls: Array.from(state.walls),
            weights: Array.from(state.weights),
            start: state.start,
            target: state.target,
            algorithm: state.algorithm,
            tool: state.tool,
            speed: state.speed,
          })
        );
      } catch (err) {
        /* storage unavailable (private mode etc.) — board just won't persist */
      }
    }, 150);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const validIndex = (i) => Number.isInteger(i) && i >= 0 && i < ROWS * COLS;
      if (Array.isArray(data.walls)) state.walls = new Set(data.walls.filter(validIndex));
      if (Array.isArray(data.weights)) state.weights = new Set(data.weights.filter(validIndex));
      if (validIndex(data.start)) state.start = data.start;
      if (validIndex(data.target) && data.target !== state.start) state.target = data.target;
      if (ALGORITHMS[data.algorithm]) state.algorithm = data.algorithm;
      if (["wall", "weight", "erase"].includes(data.tool)) state.tool = data.tool;
      if (Number.isFinite(data.speed)) state.speed = Math.min(100, Math.max(1, data.speed));
      state.walls.delete(state.start);
      state.walls.delete(state.target);
      state.weights.delete(state.start);
      state.weights.delete(state.target);
      for (const i of state.walls) state.weights.delete(i);
    } catch (err) {
      /* corrupted saved state — fall back to defaults */
    }
  }

  /* ----- rendering ----- */
  const cells = [];
  gridEl.style.gridTemplateColumns = "repeat(" + COLS + ", 1fr)";
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < ROWS * COLS; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = String(i);
    cells.push(cell);
    fragment.appendChild(cell);
  }
  gridEl.appendChild(fragment);
  els.gridMeta.textContent = COLS + " × " + ROWS + " grid · " + ROWS * COLS + " nodes";

  function renderCell(index) {
    const cell = cells[index];
    let cls = "cell";
    if (state.walls.has(index)) cls += " wall";
    else if (state.weights.has(index)) cls += " weight";
    if (state.visitedShown.has(index)) cls += " visited";
    if (state.pathShown.has(index)) cls += " path";
    if (index === state.start) cls += " start";
    if (index === state.target) cls += " target";
    cell.className = cls;
  }

  function renderAll() {
    for (let i = 0; i < cells.length; i++) renderCell(i);
  }

  function setStatus(message, isError) {
    els.statusText.textContent = message;
    els.statusText.classList.toggle("is-error", Boolean(isError));
  }

  function resetStats() {
    els.statVisited.textContent = "—";
    els.statPath.textContent = "—";
    els.statCost.textContent = "—";
    els.statTime.textContent = "—";
  }

  function clearPathVisual() {
    const touched = new Set([...state.visitedShown, ...state.pathShown]);
    state.visitedShown.clear();
    state.pathShown.clear();
    touched.forEach(renderCell);
  }

  function cancelAnimation() {
    animationToken++;
    state.animating = false;
    els.visualizeBtn.disabled = false;
  }

  /* ----- controls ----- */
  function syncAlgorithmUI() {
    const info = ALGORITHMS[state.algorithm];
    els.algoSelect.value = state.algorithm;
    els.algoDescription.textContent = info.description;
    els.complexityNote.textContent = info.complexity;
  }

  function syncToolUI() {
    els.toolButtons.forEach((btn) => {
      const active = btn.dataset.tool === state.tool;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function syncSpeedUI() {
    els.speedRange.value = String(state.speed);
    els.speedValue.textContent = state.speed + "/100";
  }

  els.algoSelect.addEventListener("change", () => {
    state.algorithm = els.algoSelect.value;
    syncAlgorithmUI();
    save();
  });

  els.toolButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tool = btn.dataset.tool;
      syncToolUI();
      save();
    });
  });

  els.speedRange.addEventListener("input", () => {
    state.speed = Number(els.speedRange.value);
    syncSpeedUI();
    save();
  });

  /* ----- drawing / dragging ----- */
  let drag = null; // { mode: "start"|"target"|"paint", action, lastIndex }

  function indexFromEvent(event) {
    const rect = gridEl.getBoundingClientRect();
    const col = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
    const row = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
    return row * COLS + col;
  }

  function applyPaint(index, action) {
    if (index === state.start || index === state.target) return;
    if (action === "wall") {
      state.weights.delete(index);
      state.walls.add(index);
    } else if (action === "weight") {
      state.walls.delete(index);
      state.weights.add(index);
    } else {
      state.walls.delete(index);
      state.weights.delete(index);
    }
    renderCell(index);
  }

  function moveMarker(which, index) {
    const other = which === "start" ? state.target : state.start;
    if (index === other || index === state[which]) return;
    const previous = state[which];
    state[which] = index;
    state.walls.delete(index);
    state.weights.delete(index);
    renderCell(previous);
    renderCell(index);
  }

  gridEl.addEventListener("pointerdown", (event) => {
    const index = indexFromEvent(event);
    if (index === null) return;
    event.preventDefault();
    cancelAnimation();
    clearPathVisual();
    resetStats();

    if (index === state.start) drag = { mode: "start", lastIndex: index };
    else if (index === state.target) drag = { mode: "target", lastIndex: index };
    else {
      let action = state.tool;
      // Clicking an existing wall/weight with its own tool erases it,
      // and the whole drag keeps erasing.
      if (action === "wall" && state.walls.has(index)) action = "erase";
      if (action === "weight" && state.weights.has(index)) action = "erase";
      drag = { mode: "paint", action, lastIndex: index };
      applyPaint(index, action);
    }
    gridEl.setPointerCapture(event.pointerId);
  });

  gridEl.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const index = indexFromEvent(event);
    if (index === null || index === drag.lastIndex) return;
    drag.lastIndex = index;
    if (drag.mode === "paint") applyPaint(index, drag.action);
    else moveMarker(drag.mode, index);
  });

  function endDrag() {
    if (!drag) return;
    drag = null;
    save();
  }
  gridEl.addEventListener("pointerup", endDrag);
  gridEl.addEventListener("pointercancel", endDrag);

  /* ----- animation ----- */
  function animateList(list, shownSet, token, batchSize) {
    return new Promise((resolve) => {
      let i = 0;
      function frame() {
        if (token !== animationToken) return resolve(false);
        const end = Math.min(list.length, i + batchSize);
        for (; i < end; i++) {
          shownSet.add(list[i]);
          renderCell(list[i]);
        }
        if (i < list.length) requestAnimationFrame(frame);
        else resolve(true);
      }
      if (list.length === 0) resolve(true);
      else requestAnimationFrame(frame);
    });
  }

  async function visualize() {
    cancelAnimation();
    const token = animationToken;
    clearPathVisual();
    resetStats();
    state.animating = true;
    els.visualizeBtn.disabled = true;

    const info = ALGORITHMS[state.algorithm];
    setStatus("Running " + info.name + "…");

    const started = performance.now();
    const result = findPath({
      rows: ROWS,
      cols: COLS,
      walls: state.walls,
      weights: state.weights,
      start: state.start,
      target: state.target,
      algorithm: state.algorithm,
    });
    const computeMs = performance.now() - started;

    // Speed slider 1..100 -> 1..41 visited nodes per frame.
    const visitedBatch = Math.max(1, Math.round(1 + Math.pow(state.speed / 100, 2) * 40));
    const finishedVisited = await animateList(result.visited, state.visitedShown, token, visitedBatch);
    if (!finishedVisited || token !== animationToken) return;

    if (result.found) {
      const pathBatch = state.speed > 80 ? 2 : 1;
      const finishedPath = await animateList(result.path, state.pathShown, token, pathBatch);
      if (!finishedPath || token !== animationToken) return;
    }

    state.animating = false;
    els.visualizeBtn.disabled = false;
    els.statVisited.textContent = String(result.visited.length);
    els.statPath.textContent = result.found ? String(result.path.length - 1) : "—";
    els.statCost.textContent = result.found ? String(result.cost) : "—";
    els.statTime.textContent = computeMs.toFixed(2) + " ms";

    if (result.found) {
      setStatus(
        info.name + " reached the target: " + (result.path.length - 1) + " steps, cost " +
          result.cost + ", after visiting " + result.visited.length + " nodes."
      );
    } else {
      setStatus(
        "No path exists — the target is walled off. " + info.name + " visited all " +
          result.visited.length + " reachable nodes. Erase some walls and try again.",
        true
      );
    }
  }

  els.visualizeBtn.addEventListener("click", visualize);

  /* ----- board actions ----- */
  els.mazeBtn.addEventListener("click", () => {
    cancelAnimation();
    clearPathVisual();
    resetStats();
    state.walls = generateMazeWalls(ROWS, COLS);
    state.weights.clear();
    // Maze corners are always carved open, so a route is guaranteed.
    state.start = 1 * COLS + 1;
    state.target = (ROWS - 2) * COLS + (COLS - 2);
    renderAll();
    save();
    setStatus("Maze generated. Start and target moved to opposite corners — press Visualize, or drag them somewhere trickier.");
  });

  els.randomWeightsBtn.addEventListener("click", () => {
    cancelAnimation();
    clearPathVisual();
    resetStats();
    let placed = 0;
    for (let i = 0; i < ROWS * COLS; i++) {
      if (i === state.start || i === state.target || state.walls.has(i)) continue;
      if (Math.random() < 0.12) {
        state.weights.add(i);
        placed++;
      }
    }
    renderAll();
    save();
    setStatus(
      placed > 0
        ? "Scattered " + placed + " weighted nodes (cost ×5). Dijkstra and A* will route around them when that is cheaper."
        : "No weighted nodes placed — the board may be mostly walls. Clear some space and try again."
    );
  });

  els.clearPathBtn.addEventListener("click", () => {
    cancelAnimation();
    clearPathVisual();
    resetStats();
    setStatus("Path cleared. Walls, weights and markers kept.");
  });

  els.clearBoardBtn.addEventListener("click", () => {
    cancelAnimation();
    clearPathVisual();
    resetStats();
    state.walls.clear();
    state.weights.clear();
    renderAll();
    save();
    setStatus("Board cleared. Draw some walls, or generate a maze.");
  });

  els.resetBtn.addEventListener("click", () => {
    cancelAnimation();
    clearPathVisual();
    resetStats();
    state.walls.clear();
    state.weights.clear();
    state.start = DEFAULT_START;
    state.target = DEFAULT_TARGET;
    state.algorithm = "dijkstra";
    state.tool = "wall";
    state.speed = 55;
    syncAlgorithmUI();
    syncToolUI();
    syncSpeedUI();
    renderAll();
    save();
    setStatus("Reset to defaults. Press Visualize to run Dijkstra on an open grid.");
  });

  /* ----- comparison ----- */
  els.compareBtn.addEventListener("click", () => {
    const order = ["dijkstra", "astar", "bfs", "dfs"];
    const rows = order.map((key) => {
      const started = performance.now();
      const result = findPath({
        rows: ROWS,
        cols: COLS,
        walls: state.walls,
        weights: state.weights,
        start: state.start,
        target: state.target,
        algorithm: key,
      });
      return { key, info: ALGORITHMS[key], result, ms: performance.now() - started };
    });

    const foundRows = rows.filter((r) => r.result.found);
    const bestCost = foundRows.length ? Math.min(...foundRows.map((r) => r.result.cost)) : null;
    const fewestVisited = Math.min(...rows.map((r) => r.result.visited.length));

    els.compareBody.innerHTML = rows
      .map(({ info, result, ms }) => {
        const badges =
          (result.found && result.cost === bestCost ? '<span class="badge badge-best">Lowest cost</span>' : "") +
          (result.visited.length === fewestVisited ? '<span class="badge">Fewest visited</span>' : "");
        return (
          "<tr><td>" + info.name + badges + "</td>" +
          "<td>" + info.optimal + "</td>" +
          "<td>" + result.visited.length + "</td>" +
          "<td>" + (result.found ? result.path.length - 1 : "No path") + "</td>" +
          "<td>" + (result.found ? result.cost : "—") + "</td>" +
          "<td>" + ms.toFixed(2) + " ms</td></tr>"
        );
      })
      .join("");

    els.compareNote.textContent = foundRows.length
      ? "Compared on the current board (" + state.walls.size + " walls, " + state.weights.size +
        " weighted nodes). Change the board above and run again."
      : "No algorithm could reach the target on this board — it is walled off. Erase some walls and run again.";
  });

  /* ----- init ----- */
  load();
  syncAlgorithmUI();
  syncToolUI();
  syncSpeedUI();
  renderAll();
  if (els.year) els.year.textContent = String(new Date().getFullYear());

  initAnimations();
}

/* Tasteful GSAP entrance/scroll animations. Initial hidden states are
   set from JS only, so content stays visible if the CDN fails. */
function initAnimations() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced || typeof window.gsap === "undefined") return;

  const gsap = window.gsap;
  const targets = document.querySelectorAll("[data-animate]");
  if (typeof window.ScrollTrigger !== "undefined") {
    gsap.registerPlugin(window.ScrollTrigger);
    targets.forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: 18,
        duration: 0.6,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    });
  } else {
    gsap.from(targets, { opacity: 0, y: 18, duration: 0.6, stagger: 0.06, ease: "power2.out" });
  }

  // Safety net: never leave on-screen content hidden if an animation is
  // interrupted. Off-screen elements keep their scroll-triggered state.
  setTimeout(() => {
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
      if (onScreen && Number(getComputedStyle(el).opacity) === 0) {
        gsap.set(el, { clearProps: "opacity,transform" });
      }
    });
  }, 4000);
}
