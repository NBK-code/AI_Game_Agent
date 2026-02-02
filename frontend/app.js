// ================= CONFIG =================

const W = 18;
const H = 10;
const TILE = 64;
const TILE_PATH = "assets/tiles/";
const MAX_STRENGTH = 10;

// ================= SCENARIO (AUTO PLACEMENT) =================

function generateSeed() {
    return Math.floor(Math.random() * 1e9);
  }
  

const SCENARIO = {
    seed: generateSeed(),
    counts: {
      boat: 8,
      camel: 2,
      shop: 2,
      oasis: 3,
      tree: 10,
      cactus: 3,
      rock: 8,
      pickaxe: 4,
      gold: 5
    }
  };
  
console.log("Scenario seed:", SCENARIO.seed);

// ================= DOM =================

const canvas = document.getElementById("worldCanvas");
const ctx = canvas.getContext("2d");
canvas.width = W * TILE;
canvas.height = H * TILE;

const resetBtn = document.getElementById("resetBtn");
const replenishBtn = document.getElementById("replenishBtn");

const invPickaxe = document.getElementById("inv-pickaxe");
const invGold = document.getElementById("inv-gold");
const invStrength = document.getElementById("inv-strength");

// ================= STATE =================

let world = [];
let locked = true;

let agentMount = null;     // null | "camel" | "boat"
let camelOnOasis = false;

let inventory = {
  pickaxe: 0,
  gold: 0,
  strength: 5
};

const IMAGES = {};

// ================= IMAGE LOADING =================

function loadImages(done) {
  const names = [
    "grass","desert","ocean",
    "pickaxe_grass","pickaxe_desert",
    "gold_grass","gold_desert",
    "oasis_desert","oasis_agent","oasis_agent_camel",
    "shop_grass","shop_agent",
    "tree","rock","cactus",
    "camel","camel_agent",
    "boat","boat_agent",
    "agent_grass","agent_desert"
  ];

  let loaded = 0;
  names.forEach(n => {
    const img = new Image();
    img.onload = () => (++loaded === names.length && done());
    img.src = TILE_PATH + n + ".png";
    IMAGES[n] = img;
  });
}

// ================= SEEDED RNG =================

function mulberry32(seed) {
    return function () {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  

// ================= WORLD =================

function generateWorld() {
    const OCEAN_BAND_WIDTH = 4;
  
    world = Array.from({ length: H }, () =>
      Array.from({ length: W }, () => ({
        terrain: "grass",
        feature: null,
        agent: false
      }))
    );
  
    const grassEnd = Math.floor((W - OCEAN_BAND_WIDTH) / 2);
    const oceanEnd = grassEnd + OCEAN_BAND_WIDTH;
  
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
  
        // Top & bottom rows are ocean
        if (y === 0 || y === H - 1) {
          world[y][x].terrain = "ocean";
          continue;
        }
  
        // Middle rows: grass | ocean | desert
        if (x < grassEnd) {
          world[y][x].terrain = "grass";
        } else if (x < oceanEnd) {
          world[y][x].terrain = "ocean";
        } else {
          world[y][x].terrain = "desert";
        }
      }
    }
  
    // Agent spawn (unchanged)
    world[3][2].agent = true;
    agentMount = null;
    camelOnOasis = false;

    // === AUTO PLACEMENT HOOK ===
    autoPlaceFeatures();
  }
  
// ================= RENDER =================

function sprite(cell) {
  if (cell.agent && agentMount === "boat") return "boat_agent";
  if (cell.agent && agentMount === "camel" && cell.feature === "oasis")
    return "oasis_agent_camel";
  if (cell.agent && agentMount === "camel") return "camel_agent";
  if (cell.agent && cell.feature === "shop") return "shop_agent";
  if (cell.agent && cell.feature === "oasis") return "oasis_agent";
  if (cell.agent) return `agent_${cell.terrain}`;

  if (!cell.feature) return cell.terrain;
  if (cell.feature === "pickaxe" || cell.feature === "gold")
    return `${cell.feature}_${cell.terrain}`;
  if (cell.feature === "oasis") return "oasis_desert";
  if (cell.feature === "shop") return "shop_grass";

  return cell.feature;
}

function draw() {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      ctx.drawImage(
        IMAGES[sprite(world[y][x])],
        x * TILE, y * TILE, TILE, TILE
      );
    }
  }
}

// ================= INVENTORY =================

function updateInventory() {
  invPickaxe.innerText = inventory.pickaxe;
  invGold.innerText = inventory.gold;
  invStrength.innerText = inventory.strength;
  updateReplenishButton();
}

// ================= REPLENISH =================

function updateReplenishButton() {
  const [ax, ay] = findAgent();
  const cell = world[ay][ax];

  const onValidTile =
    cell.feature === "shop" || cell.feature === "oasis";

  replenishBtn.disabled = !(
    onValidTile &&
    inventory.gold >= 1 &&
    inventory.strength < MAX_STRENGTH
  );
}

replenishBtn.onclick = () => {
  if (replenishBtn.disabled) return;

  inventory.gold -= 1;
  inventory.strength = Math.min(
    MAX_STRENGTH,
    inventory.strength + 5
  );

  updateInventory();
};

// ================= OASIS RULE =================

function canPlaceOasis(x, y) {
  if (world[y][x].terrain !== "desert") return false;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
      if (world[ny][nx].terrain !== "desert") return false;
    }
  }
  return true;
}

// ================= AUTO PLACEMENT HELPERS =================

function canPlaceFeature(tool, x, y) {
    const cell = world[y][x];
    if (cell.feature) return false;
  
    const t = cell.terrain;
  
    const ok =
      (tool === "boat" && t === "ocean") ||
      (tool === "camel" && t === "desert") ||
      (tool === "oasis" && t === "desert") ||
      (["pickaxe","gold"].includes(tool) && t !== "ocean") ||
      (["tree","rock","shop"].includes(tool) && t === "grass") ||
      (tool === "cactus" && t === "desert");
  
    if (!ok) return false;
    if (tool === "oasis" && !canPlaceOasis(x, y)) return false;
  
    return true;
  }
  
// ================= AUTO FEATURE PLACEMENT =================

function autoPlaceFeatures() {
    const rng = mulberry32(SCENARIO.seed);
    const MAX_TRIES = 1000;
  
    Object.entries(SCENARIO.counts).forEach(([tool, count]) => {
      let placed = 0;
      let tries = 0;
  
      while (placed < count && tries < MAX_TRIES) {
        const x = Math.floor(rng() * W);
        const y = Math.floor(rng() * H);
  
        if (canPlaceFeature(tool, x, y)) {
          world[y][x].feature = tool;
          placed++;
        }
  
        tries++;
      }
  
      if (placed < count) {
        console.warn(
          `Auto-placement: only placed ${placed}/${count} ${tool}`
        );
      }
    });
  }
  

// ================= AGENT MOVEMENT =================

function findAgent() {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (world[y][x].agent) return [x, y];
}

function movementCost(from, to) {
  if (agentMount === "camel") return 0;
  if (agentMount === "boat") return 0;
  if (to.terrain === "desert") return 1;
  return 0;
}

function move(dx, dy) {
  if (!locked) return;

  const [ax, ay] = findAgent();
  const nx = ax + dx;
  const ny = ay + dy;
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;

  const from = world[ay][ax];
  const to = world[ny][nx];

  const cost = movementCost(from, to);
  if (inventory.strength < cost) return;

  // ===== CAMEL =====
  if (agentMount === "camel") {

    if (
        to.terrain === "desert" &&
        to.feature === "cactus" &&
        (inventory.pickaxe <= 0 || inventory.strength < 1)
      ) {
        return;
      }

    if (to.terrain === "desert") {
      if (to.feature === "camel") return;

      if (!camelOnOasis) from.feature = null;
      from.agent = false;
      camelOnOasis = false;

      if (to.feature === "oasis") {
        camelOnOasis = true;
      } else if (to.feature === "pickaxe") {
        inventory.pickaxe++;
        to.feature = "camel";
      } else if (to.feature === "gold") {
        inventory.gold++;
        to.feature = "camel";
      } else if (to.feature === "cactus") {
        inventory.pickaxe--;
        inventory.strength -= 1;
        to.feature = "camel";
      } else {
        to.feature = "camel";
      }

      inventory.strength -= cost;
      to.agent = true;
      updateInventory();
      draw();
      return;
    }

    if (to.terrain === "grass") {
      from.agent = false;
      camelOnOasis = false;
      agentMount = null;
      inventory.strength -= cost;
      to.agent = true;
      updateInventory();
      draw();
      return;
    }

    if (to.terrain === "ocean" && to.feature === "boat") {
        from.agent = false;          // camel stays
        agentMount = "boat";         // agent switches mount
        to.agent = true;
        updateInventory();
        draw();
        return;
      }

    return;
  }

  // ===== BOAT =====
  if (agentMount === "boat") {

    if (to.terrain === "ocean") {
      if (to.feature === "boat") return;

      from.feature = null;
      from.agent = false;
      to.feature = "boat";
      to.agent = true;
      updateInventory();
      draw();
      return;
    }

    from.agent = false;
    agentMount = null;
    inventory.strength -= cost;
    to.agent = true;
    updateInventory();
    draw();
    return;
  }

  // ===== ON FOOT =====
  if (to.terrain === "ocean" && to.feature !== "boat") return;

  if (to.feature === "camel") {
    agentMount = "camel";
    camelOnOasis = false;
  } else if (to.feature === "boat") {
    agentMount = "boat";
  } else if (to.feature === "pickaxe") {
    inventory.pickaxe++;
    to.feature = null;
  } else if (to.feature === "gold") {
    inventory.gold++;
    to.feature = null;
  } else if (to.feature === "tree") {
    if (inventory.pickaxe <= 0 || inventory.strength < 1) return;
    inventory.pickaxe--;
    inventory.strength -= 1;
    to.feature = null;
  } else if (to.feature === "cactus") {
    if (inventory.pickaxe <= 0 || inventory.strength < 1) return;
    inventory.pickaxe--;
    inventory.strength -= 1;
    to.feature = null;
  } else if (to.feature === "rock") {
    if (inventory.pickaxe <= 0 || inventory.strength < 2) return;
    inventory.pickaxe--;
    inventory.strength -= 2;
    to.feature = null;
  }

  inventory.strength -= cost;
  from.agent = false;
  to.agent = true;
  updateInventory();
  draw();
}

// ================= CONTROLS =================

window.addEventListener("keydown", e => {
  if (e.key === "ArrowUp") move(0,-1);
  if (e.key === "ArrowDown") move(0,1);
  if (e.key === "ArrowLeft") move(-1,0);
  if (e.key === "ArrowRight") move(1,0);
});

// ================= LOCK / RESET =================

resetBtn.onclick = () => {
  inventory = { pickaxe:0, gold:0, strength:5 };
  agentMount = null;
  camelOnOasis = false;
  locked = true;

  generateWorld();
  updateInventory();
  draw();
};

// ================= INIT =================

loadImages(() => {
  locked = true;
  generateWorld();
  updateInventory();
  draw();
});
