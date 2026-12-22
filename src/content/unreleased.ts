/**
 * src/content/unreleased.ts
 * -------------------------
 * C1.10 orphan-item disposition. Items that exist in the registry (so their ids stay valid in
 * saves and the ItemId union) but have no acquisition source in the 2D game. Each is a narrative
 * beat whose quest hand-over was never authored. They are NOT obtainable and NOT deleted.
 * Owner decision to implement the beats or keep them reserved: C5.9. Pure DATA, read by
 * tools/validate-content.ts only; the game never imports it.
 */
export const UNRELEASED_ITEMS: Record<string, string> = {
  forge_token: "Quest prop; forge hand-over beat never authored. Reserved.",
  seam_marker: "Quest prop; mining-seam survey beat never authored. Reserved.",
  greyoak_bough: "Quest prop; greyoak delivery beat never authored. Reserved.",
  orun_shard_large: "Quest prop (The Shard); Orun hand-over beat never authored. Reserved.",
  berric_notes: "Quest prop; sibling berric_ledger is granted, notes beat never authored. Reserved.",
  maret_key: "Quest prop; Maret hand-over never authored. Reserved.",
  sera_lens: "Quest prop; Pale Record lens beat never authored. Reserved.",
  lenne_token: "Quest prop; sibling lodge_token is granted, Lenne beat never authored. Reserved.",
  lodge_badge: "Quest prop; lodge hand-over never authored. Reserved.",
  sera_cipher_pendant: "Quest prop; cipher beat never authored. Reserved.",
  pale_record_pass: "Granted only in the separate first-person prototype (rpg/); not part of the 2D game. Reserved.",
};
