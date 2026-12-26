/**
 * src/main.ts
 * -----------
 * The wiring. This is the ONLY place that connects a concrete core to the
 * client. Right now the core is local (it runs in the same browser tab), but
 * because the client only talks to it through the `CoreBridge` seam below,
 * a future multiplayer build can swap this out for a network connection that
 * sends the same intents to a server and receives the same state back — with
 * NO changes to the core or the client (that's the whole point of RULE 2).
 *
 * Startup flow: a local "log in" screen picks (or creates) a character account;
 * a new character goes through the colour creator first. Only then is the world
 * built and the chosen save laid onto it.
 */

import "./client/compat.ts"; // runtime polyfills — must load first
import { getArtMode, setArtMode, seamStats } from "./client/art/provider.ts";
import "./style.css";
import { content, playerStart } from "./content/index.ts";
import type { Ctx, Intent } from "./core/types.ts";
import {
  applyIntent,
  buildWalkability,
  createWorld,
  stationActions,
  tick,
} from "./core/worldCore.ts";
import { hydratePlayer, serializePlayer } from "./core/save.ts";
import { ContextMenu } from "./client/contextMenu.ts";
import { Dialogue } from "./client/dialogue.ts";
import { Guide } from "./client/guide.ts";
import { Tutorial } from "./client/tutorial.ts";
import { Intro } from "./client/intro.ts";
import { Primer } from "./client/primer.ts";
import { Game, type CoreBridge } from "./client/loop.ts";
import { Hud } from "./client/hud.ts";
import {
  clearAllSaves,
  listAccounts,
  loadSave,
  maybeRequestPersistence,
  markSynced,
  stampForCloud,
  readSave,
  readSaveFor,
  setCurrentAccount,
  writeSave,
} from "./client/storage.ts";
import { CharacterCreator, type CreatedCharacter } from "./client/characterCreator.ts";
import * as avatarArt from "./client/avatar.ts";
import { drawHumanoid, drawNpc } from "./client/render.ts";
import { humanoidKit } from "./client/monsterKit.ts";
import { DEFAULT_APPEARANCE } from "./client/avatar.ts";
import { resolveGear } from "./client/gearLook.ts";
import { isNameAvailable, reserveName } from "./client/nameRegistry.ts";
import { currentUser, recoveryToken, signOut } from "./client/supabase.ts";
import { submitCurrent } from "./client/social.ts";
import { audio } from "./client/audio.ts";
import { ping, setStateProvider } from "./client/ops.ts";
import { founderEntitled, loadFounderEntitlement, maybeShowFounderClaim } from "./client/founder.ts";
import { loadCloud, saveCloud, deleteCloud, type CloudFailure } from "./client/cloudSave.ts";
import { gateLocalSave, mountSaveIndicator } from "./client/saveUI.ts";
import { reconcileAtLogin } from "./client/saveFlow.ts";
import { registerOfflineShell } from "./client/swClient.ts";

// The opening atmosphere lines — mood first, mechanics never. Framed as legend
// (never stated as fact) to honour the world's load-bearing ambiguity.
const INTRO_LINES = [
  "They say there were Two, before the world began. One perished — and the stone, the river, the mountain are his body still, and remember being a god.",
  "The other remained: the pale moon, who watches — and will not say what she did, or why.",
  "You come to the Knuckle Hills with empty hands, and a road that asks only that you walk it.",
];

// Test seam (?test=1), armed before the sign-in screen so an automated run can
// verify the theme really sounds on the very first screen.
if (new URLSearchParams(location.search).has("test")) {
  (window as unknown as Record<string, unknown>)["__varathAudio"] = audio;
}

// --- The client supplies time + randomness (the core never does). ---
// `now` is monotonic (resets per reload); `epoch` is wall-clock, for farming.
function ctxAt(nowMs: number): Ctx {
  return { now: nowMs, rng: Math.random, epoch: Date.now() };
}

/** Automated-run flag: skips the sign-in gate and the opening cinematics, and
 *  opens the `__varath` handle so a script can drive real intents. Read once so
 *  every check agrees. */
const TEST_MODE = new URLSearchParams(location.search).has("test");
/** `?test=creator` stops at the character creator instead of walking past it,
 *  so the screenshot tour can photograph the screen the automated boot exists
 *  to skip. Any other `?test` value boots straight into the world as before. */
const TEST_CREATOR = new URLSearchParams(location.search).get("test") === "creator";

// --- Grab the page elements up front. ---
const canvas = document.getElementById("game") as HTMLCanvasElement | null;
const hudRoot = document.getElementById("hud") as HTMLElement | null;
const app = document.getElementById("app") as HTMLElement | null;
if (!canvas || !hudRoot || !app) {
  throw new Error("Missing #game / #hud / #app elements in index.html");
}

// The contact-sheet seam. `tools/sheet.ts` draws the figure in every hair style,
// every facing, every build and a few gear loadouts onto one page — the only way
// to see at a glance that two styles have collapsed onto the same silhouette.
// The sheet's layout lives in the tool, not in the game; all the game has to do
// is hand over the art module. Test builds only.
if (TEST_MODE) {
  (window as unknown as Record<string, unknown>)["__varathArt"] = {
    ...avatarArt, resolveGear, content,
    // The OTHER two humanoid stacks. The player has had a contact sheet since
    // the character pass; the townsfolk and the sixty humanoid foes have never
    // been visible at a size where a silhouette can be judged at all.
    drawNpc, drawHumanoid, humanoidKit,
  };
}

// --- Sign-in gate: you must be signed in (same account as the idle game)
//     before reaching character creation or your save. A live session is kept
//     in localStorage, so returning visitors skip straight past the login. ---
function start(): void {
  audio.setMode("menu"); // the Varath theme plays over the menus
  // Test seam (?test=1): skip the sign-in gate entirely and boot a purely local
  // character. Automated screenshot runs need a deterministic, one-step start;
  // the same flag also opens the `__varath` handle at the end of boot().
  if (TEST_MODE) { void playOffline(); return; }
  // A reset or confirmation link from before the studio became the front door
  // can still land here holding a live credential. Only the studio's account
  // page can spend it, so hand it over with the fragment intact.
  if (recoveryToken() !== "" || /(^|[#&?])error_code=/.test(location.search + location.hash)) {
    location.replace(`${STUDIO}/account${location.search}${location.hash}`);
    return;
  }
  if (currentUser()) { void afterLogin(); return; }
  showGate();
}

/*
 * THERE IS NO SIGN-IN IN THIS GAME. The studio is the one front door: signed
 * out, this screen sends the player to its account page with next=/world/,
 * which brings them straight back here signed in. The sign-in is shared under
 * the studio's address, so arriving back IS being signed in.
 *
 * A BUTTON, NOT A REDIRECT: if the studio accepts a session this game cannot
 * use, an automatic bounce would loop between the two pages forever.
 *
 * OFFLINE PLAY (restored 2026-12-18 on the owner's direction; it had been removed
 * on purpose in 1d3b51a): a purely local character in its own slot, signed out, so
 * every shared service (Exchange, trade, duels, chat, presence, hiscores) is off
 * by construction. It is never merged into an account — see afterLogin().
 */
const STUDIO = "https://ivstudios.vercel.app";
const SIGN_IN = `${STUDIO}/account?next=%2Fworld%2F`;
const STUDIO_LINK = `<a class="iv-studio" href="${STUDIO}/"><b>Iron</b><i>Vail</i>&nbsp;Studios</a>`;

function showGate(message = ""): void {
  const offline = loadSave(OFFLINE_ACCOUNT).status !== "none"; // a damaged offline save still counts as "a character exists" (never offered as a fresh start)
  const back = document.createElement("div");
  back.className = "login-backdrop";
  back.innerHTML = `
    <div class="login-box iv-acct">
      ${STUDIO_LINK}
      <div class="login-title">VARATH</div>
      <div class="login-sub">Sign in to enter the world.</div>
      <div class="iv-form">
        <a class="iv-go" id="gate-signin" href="${SIGN_IN}">Sign in to play</a>
        <a class="iv-alt" href="${SIGN_IN}#create">Create an account</a>
        <button class="iv-alt quiet" id="gate-offline" type="button">${offline ? "Continue your offline character" : "Play offline"}</button>
        <div class="iv-note">Offline keeps one character on this device only. No Exchange, trading, duels, chat or hiscores, and it never joins an account.</div>
      </div>
      <div class="login-msg iv-msg"></div>
      <div class="iv-foot"><b>One IronVail account</b> opens Varath World, Varath and Hearthkeep.
        Sign in at the studio and you come straight back here, to your character.</div>
    </div>`;
  (back.querySelector(".login-msg") as HTMLElement).textContent = message;
  back.querySelector("#gate-offline")?.addEventListener("click", () => {
    audio.unlock();
    back.remove();
    void playOffline();
  });
  app!.appendChild(back);
}

/** Signed in with a character: say whose it is before walking into the world,
 *  so the game opens on the character rather than dropping you in mid-step. */
function showCharacter(data: unknown, enter: () => void): void {
  const d = (data ?? {}) as Record<string, unknown>;
  const look = (d["appearance"] ?? {}) as Record<string, unknown>;
  const name = typeof look["name"] === "string" && look["name"].trim() !== "" ? look["name"] : "Your character";
  const meta: string[] = [];
  const mode = d["mode"];
  if (typeof mode === "string" && mode !== "standard") meta.push(mode[0]!.toUpperCase() + mode.slice(1));
  const quests = Array.isArray(d["questsDone"]) ? d["questsDone"].length : 0;
  meta.push(`${quests} quest${quests === 1 ? "" : "s"} done`);
  const hours = typeof d["playMs"] === "number" ? Math.floor(d["playMs"] / 3_600_000) : 0;
  meta.push(hours < 1 ? "under an hour played" : `${hours}h played`);
  const back = document.createElement("div");
  back.className = "login-backdrop";
  back.innerHTML = `
    <div class="login-box iv-acct">
      ${STUDIO_LINK}
      <div class="login-title">VARATH</div>
      <div class="login-sub">Your character.</div>
      <div class="char-card"><b></b><span></span></div>
      <div class="iv-form">
        <button class="iv-go" id="char-enter" type="button">Enter the world</button>
        <button class="iv-alt quiet" id="char-signout" type="button">Sign out</button>
      </div>
      <div class="iv-foot">One character per account, kept on the account — it follows you to any device.</div>
    </div>`;
  // textContent: the name is whatever the player typed.
  (back.querySelector(".char-card b") as HTMLElement).textContent = name;
  (back.querySelector(".char-card span") as HTMLElement).textContent = meta.join(" · ");
  back.querySelector("#char-enter")!.addEventListener("click", () => {
    audio.unlock();
    back.remove();
    enter();
  });
  back.querySelector("#char-signout")!.addEventListener("click", () => {
    signOut();
    back.remove();
    showGate();
  });
  app!.appendChild(back);
}

// --- Offline play: a purely local character (its own save slot, never synced).
//     Lets the downloadable single-file build — or anyone without an account —
//     play with progress kept in this browser. cloudReady=false so boot never
//     touches the cloud. ---
const OFFLINE_ACCOUNT = "__offline__";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function playOffline(): Promise<void> {
  setCurrentAccount(OFFLINE_ACCOUNT);
  // Never offer a new character over a save that exists but cannot be read, or that is gone (C1.2, C1.17).
  const gate = await gateLocalSave(app!, { retry: () => void playOffline(), signInUrl: SIGN_IN });
  if (gate === "handled") return;
  if (gate === "play") { boot(null, false); return; }
  // An automated run has nobody to work the colour creator, so it gets the
  // default look under a fixed name — unless the run is here to look AT the
  // creator, in which case it stops on it.
  if (TEST_MODE && !TEST_CREATOR) { boot({ ...DEFAULT_APPEARANCE, name: "Testwalker" }, false); return; }
  new CharacterCreator(app!, { takenNames: [], onCreate: (c) => boot(c, false) });
}

// --- Cloud-first load: a character follows the account to any device.
//     The cloud row is the source of truth; the local save is a fast mirror /
//     offline fallback. We are careful NEVER to overwrite the cloud after a
//     failed (offline) read, so a flaky connection can't wipe a real save. ---
async function afterLogin(): Promise<void> {
  const user = currentUser();
  if (!user) { start(); return; }

  // A character made on this device before cloud saves existed (keyed by name).
  // ONLY a pre-cloud, name-keyed character qualifies. The offline slot and any other
  // account's slot (a UUID) must never be adopted: a local character is never merged
  // into a cloud account automatically (V2 isolation rule; also stops a second account
  // on a shared device from inheriting the first one's character).
  const priorNames = listAccounts().filter((n) => n !== user.id && n !== OFFLINE_ACCOUNT && !UUID_RE.test(n));
  const priorSave = priorNames.length > 0 ? readSaveFor(priorNames[0]!) : null;

  setCurrentAccount(user.id); // saves now target this account's slot

  const localLoad = loadSave(); // classifies the local copy; an unreadable one is set aside, never overwritten
  const cloud = await loadCloud();
  await loadFounderEntitlement(); // supporter status for this account (fail-silent)

  // A sign-in the server will not accept cannot be fixed by retrying, and
  // playing on from a local copy would quietly stop syncing. Ask for it again —
  // signing in re-enters here with a fresh token. This comes before the local
  // fallback on purpose: it is the one failure the player can actually fix.
  if (!cloud.ok && cloud.why === "signin") {
    signOut();
    showGate("Your sign-in had expired. Sign in again to load your world — nothing was lost.");
    return;
  }

  // Cloud unreachable — its state is unknown. Play from a local copy if we have
  // one (cloudReady=false: we won't push and risk clobbering), else explain.
  if (!cloud.ok) {
    if (localLoad.status === "corrupt" || localLoad.status === "newer") {
      // The local copy cannot be used and the cloud cannot be read: explain, never start fresh.
      void gateLocalSave(app!, { retry: () => void afterLogin(), signInUrl: SIGN_IN });
      return;
    }
    const local = readSave() ?? priorSave;
    if (local) {
      if (!readSave()) writeSave(local);
      boot(null, false);
    } else {
      showCloudProblem(cloud.why, cloud.detail);
    }
    return;
  }

  // Cloud has a save: it wins. Mirror it locally and play.
  if (cloud.data) {
    if (localLoad.status === "newer") { void gateLocalSave(app!, { retry: () => void afterLogin(), signInUrl: SIGN_IN }); return; }
    // C1.6: pull / keep / ask by revision, never by clock; the copy not used is backed up.
    const r = await reconcileAtLogin(app!, localLoad, cloud.data);
    showCharacter(r.data, () => boot(null, true));
    return;
  }

  // Cloud reached but empty. Migrate this device's existing character up, or
  // start a brand-new one.
  if (priorSave) {
    writeSave(priorSave);
    showCharacter(priorSave, () => boot(null, true)); // boot's first cloud push uploads it
    return;
  }
  new CharacterCreator(app!, {
    takenNames: [],
    checkName: isNameAvailable,
    reserveName,
    onCreate: (c) => boot(c, true),
  });
}

// --- Shown only when the cloud can't be read and there's nothing local to
//     fall back to: starting fresh here could overwrite a save we just couldn't
//     see, so no new character. But it must never be a dead end — it used to
//     offer only Retry, which reloads into the same answer when the answer is a
//     refusal rather than a dropped connection. ---
function showCloudProblem(why: CloudFailure, detail: string): void {
  const back = document.createElement("div");
  back.className = "login-backdrop";
  const say = why === "offline"
    ? "Check your connection — we won't start a new character while your cloud save is out of reach."
    : "The save server answered, but refused. We won't start a new character until it lets us see your save.";
  back.innerHTML = `
    <div class="login-box iv-acct">
      ${STUDIO_LINK}
      <div class="login-title">VARATH</div>
      <div class="login-sub">${why === "offline" ? "Couldn't reach your saved world." : "Couldn't open your saved world."}</div>
      <div class="login-msg iv-msg">${say}</div>
      <div class="login-raw"></div>
      <button class="login-go iv-go" type="button">Retry</button>
      <button class="login-create iv-alt" type="button">Sign out</button>
      <div class="iv-foot">We won't start a new character while your saved one is out of reach.</div>
    </div>`;
  // textContent, not markup: this is whatever the server said.
  (back.querySelector(".login-raw") as HTMLElement).textContent = detail;
  (back.querySelector(".login-go") as HTMLElement).addEventListener(
    "click", () => window.location.reload(),
  );
  (back.querySelector(".login-create") as HTMLElement).addEventListener("click", () => {
    signOut();
    back.remove();
    showGate();
  });
  app!.appendChild(back);
}

// --- Build the world for the chosen account and start playing.
//     `cloudReady` is true only when we've confirmed the cloud's state this
//     session; cloud writes are gated on it so an offline start can't clobber. ---
function boot(newChar: CreatedCharacter | null, cloudReady: boolean): void {
  const startNow = performance.now();
  const state = createWorld(content, playerStart, ctxAt(startNow));

  // Lay any saved progress back onto the fresh world (ignored if missing).
  const restored = hydratePlayer(state, content, readSave());
  // A brand-new character stamps its full look (name, colours, styles).
  if (newChar) {
    const { mode, ...look } = newChar;
    state.player.appearance = { ...look };
    // The account mode is chosen once, at creation, and only here.
    if (mode && mode !== "standard") state.player.mode = mode;
  }

  // Founder entitlement → the "founder" flag (server-authoritative; see
  // FOUNDER.md). Purely cosmetic; the one-time claim window opens after start.
  if (founderEntitled() && !state.player.flags.includes("founder")) {
    state.player.flags.push("founder");
  }

  // Walkability depends on story flags (a quest can remove a barrier — e.g. the
  // pier gate). Rebuild it whenever the flag set changes so a gate opens the
  // moment its quest completes, without a reload. Built AFTER hydrate so a loaded
  // save's flags are already in place. Creature/seal changes are handled live
  // inside the walkable function, so only flag changes need a rebuild.
  let walkImpl = buildWalkability(content, state);
  let walkFlags = state.player.flags.length;
  const walkable = (x: number, y: number): boolean => {
    if (state.player.flags.length !== walkFlags) {
      walkImpl = buildWalkability(content, state);
      walkFlags = state.player.flags.length;
    }
    return walkImpl(x, y);
  };

  const bridge: CoreBridge = {
    state,
    content,
    walkable,
    stationRecipes(station) {
      return stationActions(content, station);
    },
    send(intent: Intent) {
      return applyIntent(state, content, intent, ctxAt(performance.now()));
    },
    tick(nowMs: number) {
      return tick(state, content, ctxAt(nowMs));
    },
  };

  // Once wiped, no autosave may run again this session — otherwise the reload's
  // own `pagehide` would re-serialise the player and resurrect the cleared save.
  let wiped = false;

  // Reset wipes the character for good — every local save on this device AND
  // the cloud — then returns to the login screen. We clear ALL local slots (not
  // just the active one) because cloud-save migration can leave an old copy that
  // would otherwise be re-adopted on reload, silently undoing the reset.
  const resetProgress = (): void => {
    const ok = window.confirm(
      "Reset this character? This erases their skills, levels and pack for good.",
    );
    if (!ok) return;
    wiped = true;
    clearAllSaves();
    const done = (): void => window.location.reload();
    // Delete the cloud copy too, or the next sign-in would restore it. Harmless
    // if there's nothing there.
    if (currentUser()) void deleteCloud().then(done, done);
    else done();
  };

  const menu = new ContextMenu(app!);
  const guide = new Guide(app!, content);
  const tutorial = new Tutorial(app!);
  let game: Game;
  const dispatch = (intent: Intent): void => game.dispatch(intent);
  // `game` is assigned just below; the slider may read zoom during Hud build,
  // so guard until the loop exists (the HUD re-syncs the slider each frame).
  // Sign out: persist first (local + cloud) so progress is safe, then drop the
  // session and return to the login screen.
  const signOutAndReturn = (): void => {
    persist(false);
    const done = (): void => { signOut(); window.location.reload(); };
    if (cloudReady && !wiped) void cloudPersist().then(done, done);
    else done();
  };

  // Idle logout: after 5 minutes with no input, save and return to the login
  // screen (handy on shared devices). Any tap/key/scroll resets the clock.
  const IDLE_MS = 5 * 60 * 1000;
  let lastActivity = Date.now();
  const bumpActivity = (): void => { lastActivity = Date.now(); };
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) {
    window.addEventListener(ev, bumpActivity, { passive: true });
  }
  window.setInterval(() => {
    if (!wiped && currentUser() && Date.now() - lastActivity >= IDLE_MS) signOutAndReturn();
  }, 20000);

  const hud = new Hud(hudRoot!, content, resetProgress, menu, dispatch, {
    get: () => game?.getZoom() ?? 1,
    set: (z) => game?.setZoom(z),
  }, () => new Primer(app!, () => {}, true), signOutAndReturn, {
    get: () => game?.getDrawDist() ?? 40,
    set: (d) => game?.setDrawDist(d),
  }, {
    get: () => game?.getLootLabels() ?? true,
    set: (v) => game?.setLootLabels(v),
  }, (slot, item) => game?.beginUseItem(slot, item));
  const dialogue = new Dialogue(app!);
  game = new Game(canvas!, bridge, hud, dialogue, app!, menu, guide, tutorial);
  // Route sent chat lines to the world so they float over the player's head, and
  // arriving nearby players' lines over their ghost.
  hud.onLocalSay = (text: string) => game.showSpeech(text);
  hud.onRemoteSay = (name: string, text: string) => game.showGhostSpeech(name, text);
  hud.nearbyPlayers = () => game.hasNearbyPlayers();

  // A discreet "Saved" flash so the player knows progress persists on its own.
  const saveTag = document.createElement("div");
  saveTag.className = "save-tag";
  saveTag.textContent = "Saved";
  hudRoot!.appendChild(saveTag);
  mountSaveIndicator(app!); // "not saved" warning, hidden while saving works

  // Local autosave: periodically and whenever the tab is hidden.
  const persist = (showTag = false): void => {
    if (wiped) return;
    const blob = serializePlayer(state);
    const saved = writeSave(blob); // false = the "not saved" indicator is showing; the next tick retries
    if (saved) maybeRequestPersistence(blob);
    if (showTag && saved) {
      saveTag.classList.remove("show");
      void saveTag.offsetWidth; // restart the fade
      saveTag.classList.add("show");
    }
  };

  // Cloud sync: push the save up so the character follows the account. Gated on
  // cloudReady (only when we've confirmed the cloud's state) so an offline start
  // can never overwrite a real save. Runs less often than the local autosave.
  let cloudInFlight = false;
  // Dedupe: an unchanged character (AFK, or the 30 s timer firing while nothing happened) sends
  // nothing. The hiscore row is only re-sent when it could have changed, i.e. when the save did.
  let lastCloudJson = "";
  let lastCloudAt = 0;
  const cloudPersist = async (): Promise<void> => {
    if (!cloudReady || wiped || cloudInFlight) return;
    cloudInFlight = true;
    try {
      const plain = serializePlayer(state);
      const blob = plain;
      // playMs ticks every frame, so it is excluded from the comparison; an otherwise identical
      // save is still re-sent every 5 minutes so time-played stays roughly right.
      const json = JSON.stringify({ ...blob, playMs: 0 });
      if (json === lastCloudJson && Date.now() - lastCloudAt < 300_000) return;
      const stamped = stampForCloud(plain as unknown as Record<string, unknown>); // same content saved locally under this revision
      if (await saveCloud(stamped.blob, state.player.appearance.name)) {
        if (stamped.localOk) markSynced(stamped.rev, stamped.rev);
        // Keep the shared hiscores board live as you play, not only when you
        // happen to open it. No-ops when signed out (reads stay public).
        await submitCurrent(content);
        lastCloudJson = json;
        lastCloudAt = Date.now();
      }
    }
    finally { cloudInFlight = false; }
  };

  window.setInterval(() => persist(true), 4000);
  window.setInterval(() => void cloudPersist(), 30000);
  window.addEventListener("pagehide", () => { persist(false); void cloudPersist(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { persist(false); void cloudPersist(); }
  });

  // Write an immediate save so a brand-new character's name and colours survive
  // a quit inside the first autosave window (4s) — locally and (if migrating a
  // local character or starting fresh) to the cloud.
  persist();
  void cloudPersist();

  // Offline app shell: registered once the game is running (never delays first play); automated
  // ?test=1 runs skip it unless they pass &sw=1, so existing tools measure what they always measured.
  registerOfflineShell(app!, { allow: !TEST_MODE || new URLSearchParams(location.search).has("sw") });

  audio.setMode("world"); // theme fades; the region's ambience takes over
  game.start();
  // Launch ops: a one-line state snapshot rides on bug reports, and one
  // session ping per page load charts daily players (fail-silent; see
  // server/ops.sql for the tables).
  setStateProvider(() => {
    const p = state.player;
    return {
      name: p.appearance.name,
      pos: { x: Math.round(p.pos.x), y: Math.round(p.pos.y) },
      hp: `${p.hp}/${p.maxHp}`,
      gold: p.gold,
      activity: p.activity.kind,
      questsDone: p.questsDone.length,
      skills: Object.fromEntries(Object.entries(p.skills).map(([k, v]) => [k, (v as { level: number }).level])),
    };
  });
  ping("session_start");
  // Test seam (?test=1): expose the live pieces so an automated gameplay run
  // can drive real intents and assert on what the player would hear/see.
  if (TEST_MODE) {
    (window as unknown as Record<string, unknown>)["__varath"] = {
      game, bridge, audio, content,
      teleport: (x: number, y: number) => game.teleport(x, y),
      // Phase 1 art seam (test builds only): flip the flag at runtime to prove rollback, and read the call counters.
      art: { get: getArtMode, set: setArtMode, stats: seamStats },
    };
  }

  // Layout-test probe (?probe=1): read-only, exposes only the player's on-screen position.
  if (new URLSearchParams(location.search).has("probe")) {
    (window as unknown as Record<string, unknown>)["__varathProbe"] = { playerScreenPos: () => game.playerScreenPos() };
  }

  const enter = (): void => {
    hud.log(
      restored
        ? `Welcome back, ${state.player.appearance.name}. The hills are as you left them.`
        : `You set foot on the Knuckle Hills, ${state.player.appearance.name}. An old man waves from the clearing.`,
    );
    // Start (or resume) the opening coach — start() self-guards on graduation
    // and on "looks advanced", so a player who quit mid-first-quest gets the
    // coach back, while veterans never see it again (Tier-0 fix).
    if (!TEST_MODE) guide.start(state.player);
    // The First Steps checklist — a brand-new hero's guided tutorial. Self-guards
    // on completion and on "looks advanced", so it runs exactly once.
    if (!TEST_MODE) tutorial.start(state.player);
    // A founder's one-time cache window — after the intro/primer, once the
    // player is actually standing in the world.
    if (!TEST_MODE) maybeShowFounderClaim(app!, state, dispatch);
  };
  // New characters get the atmosphere intro, then the controls primer, then the
  // world (where the contextual guide takes over). Returning players drop in.
  // An automated run wants the world, not the cinematics.
  if (restored || TEST_MODE) enter();
  else new Intro(app!, INTRO_LINES, () => new Primer(app!, enter));
}

start();
