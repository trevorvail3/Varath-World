/**
 * src/client/saveFlow.ts
 * ----------------------
 * Sign-in-time reconcile of the local and the account (cloud) save (registry C1.6, SD-6).
 * The decision is the pure `decideReconcile` in saveCore.ts; this file applies it: it pulls, keeps
 * local, or asks the player, and always keeps the copy that is not used. It is only called after a
 * SUCCESSFUL cloud read (a failed read never reaches a write, see main.ts afterLogin).
 */

import { decideReconcile } from "./saveCore.ts";
import { adoptSave, keepLoser, markSynced, parseCloudBlob, readSynced, type LoadResult } from "./storage.ts";
import { askLocalOrCloud } from "./saveUI.ts";

export async function reconcileAtLogin(
  app: HTMLElement, local: LoadResult, cloudData: unknown,
): Promise<{ use: "local" | "cloud"; data: unknown; cloudReady: true }> {
  const cloud = parseCloudBlob(cloudData);
  if (!cloud) return { use: "local", data: local.data, cloudReady: true }; // unreadable shape: never overwrite local with it
  const dec = decideReconcile({
    local: local.data && local.meta ? { blob: local.data, meta: local.meta } : null,
    cloud, cloudRead: true, synced: readSynced(),
  });
  const pull = (): { use: "cloud"; data: unknown; cloudReady: true } => {
    adoptSave(cloud.blob, "account copy pulled at sign-in", { cloudRev: cloud.meta.rev });
    return { use: "cloud", data: cloud.blob, cloudReady: true };
  };
  if (dec.action === "pull") return pull();
  if (dec.action === "push") return { use: "local", data: local.data, cloudReady: true }; // boot's first cloud write sends it
  if (dec.action === "ask" && local.data) {
    const choice = await askLocalOrCloud(app, local.data, cloud.blob);
    if (choice === "cloud") return pull();
    return { use: "local", data: local.data, cloudReady: true }; // loser (cloud copy) already kept; boot pushes local
  }
  // none: in sync (or nothing anywhere). Record the lineage so later differences are ordered correctly.
  if (local.data && local.meta) markSynced(local.meta.rev, cloud.meta.rev);
  return { use: "local", data: local.data ?? cloud.blob, cloudReady: true };
}
export { keepLoser };
