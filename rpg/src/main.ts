/**
 * Varath RPG — boot. Builds the world behind a loading bar, then hands over to
 * the title screen. One requestAnimationFrame loop drives everything.
 */
import { Game } from "./game/game.ts";
import { UI } from "./ui/ui.ts";

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

async function boot() {
  const loading = document.getElementById("loading")!;
  if (!webglOK()) { loading.hidden = true; document.getElementById("nogl")!.hidden = false; return; }
  const bar = loading.querySelector(".lbar i") as HTMLElement;
  const label = loading.querySelector(".llabel") as HTMLElement;
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const game = new Game(canvas);
  const ui = new UI(game);
  game.ui = ui;
  await game.build((t, l) => { bar.style.width = `${Math.round(t * 100)}%`; label.textContent = l; });
  loading.classList.add("done");
  setTimeout(() => (loading.hidden = true), 600);

  // Hold the camera on the hills behind the title.
  game.player.pos.set(-20, game.terrain.heightAt(-20, -80) + 14, -80);
  game.player.yaw = -0.6; game.player.pitch = -0.08;
  game.sky.time = 0.3;

  const start = () => {
    ui.closeAll();
    ui.showHud(true);
    game.paused = false;
    game.audio.start();
    game.input.lock();
  };
  ui.showTitle(
    (name, calling) => {
      game.newGame(name, calling);
      ui.showIntro(game.name, start);
    },
    () => { if (game.load()) start(); else ui.notify("That save could not be read.", "warn"); },
  );

  // Click the canvas to recapture the mouse.
  canvas.addEventListener("click", () => { if (game.started && !ui.isOpen()) game.input.lock(); });

  let last = performance.now(), acc = 0, frames = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt; frames++;
    if (acc > 1) { game.fps = frames / acc; acc = 0; frames = 0; }
    try { game.update(dt); } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  (window as unknown as { varath: Game }).varath = game;
}

boot();
