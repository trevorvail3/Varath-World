/**
 * What you carry and what you wear. Items stack by id; equipping a stack's id
 * wears one of it. Smithing improvements are tracked per item id ("your
 * Ashiron Sword is Fine"), which keeps saves tiny and the UI honest.
 */
import { ITEMS, item, type EquipSlot, type Item } from "../canon.ts";

export const QUALITY = ["", "Fine", "Superior", "Exquisite", "Flawless"];

export class Inventory {
  counts = new Map<string, number>();
  equipped: Partial<Record<EquipSlot, string>> = {};
  improved = new Map<string, number>();
  onChange: () => void = () => {};

  count(id: string) { return this.counts.get(id) ?? 0; }
  add(id: string, n = 1) {
    if (!ITEMS[id] || n <= 0) return;
    this.counts.set(id, this.count(id) + n);
    this.onChange();
  }
  remove(id: string, n = 1): boolean {
    const c = this.count(id);
    if (c < n) return false;
    if (c === n) {
      this.counts.delete(id);
      for (const s of Object.keys(this.equipped) as EquipSlot[]) if (this.equipped[s] === id) delete this.equipped[s];
    } else this.counts.set(id, c - n);
    this.onChange();
    return true;
  }
  get gold() { return this.count("worn_coin"); }

  weight(): number {
    let w = 0;
    for (const [id, n] of this.counts) w += (ITEMS[id]?.weight ?? 0) * n;
    return w;
  }

  isEquipped(id: string) { return Object.values(this.equipped).includes(id); }

  equip(id: string): string | null {
    const it = ITEMS[id];
    if (!it?.slot || !this.count(id)) return null;
    if (this.equipped[it.slot] === id) { delete this.equipped[it.slot]; this.onChange(); return "unequipped"; }
    this.equipped[it.slot] = id;
    // A two-handed weapon empties the off-hand, and vice versa.
    if (it.slot === "mainhand" && it.twoHand) delete this.equipped.offhand;
    if (it.slot === "offhand") {
      const mh = this.equipped.mainhand ? ITEMS[this.equipped.mainhand] : undefined;
      if (mh?.twoHand) delete this.equipped.mainhand;
    }
    this.onChange();
    return "equipped";
  }

  get weapon(): Item | undefined { const id = this.equipped.mainhand; return id ? item(id) : undefined; }
  get shield(): Item | undefined { const id = this.equipped.offhand; return id ? item(id) : undefined; }

  /** Improvement level of an item, 0–4. */
  quality(id: string) { return this.improved.get(id) ?? 0; }
  displayName(id: string) { const q = this.quality(id); return (q ? `${QUALITY[q]} ` : "") + item(id).name; }

  /** Sum of armour defence, after improvements. */
  armourDef(): number {
    let d = 0;
    for (const [s, id] of Object.entries(this.equipped)) {
      if (!id || s === "mainhand") continue;
      const it = item(id);
      d += it.def * (1 + this.quality(id) * 0.12);
    }
    return d;
  }
  heavyPieces(): number {
    return Object.entries(this.equipped).filter(([s, id]) => id && s !== "mainhand" && item(id).armourClass === "heavy").length;
  }

  toJSON() { return { counts: [...this.counts], equipped: this.equipped, improved: [...this.improved] }; }
  load(d: ReturnType<Inventory["toJSON"]>) {
    this.counts = new Map(d.counts.filter(([id]) => ITEMS[id]));
    this.equipped = d.equipped ?? {};
    this.improved = new Map(d.improved ?? []);
  }
}
