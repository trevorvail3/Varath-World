/**
 * Character progression.
 *
 * Skills are Varath's canon skills, trained the Elder Scrolls way — by use.
 * Swing a sword and Edge rises; take a blow on a shield and Ward does; cast and
 * Devotion does. Every skill-up counts toward the next character level, and a
 * level buys +10 to Health, Grace or Stamina plus one perk.
 */

export type SkillId = "edge" | "vigour" | "ward" | "draw" | "faith" | "vitality" | "agility" | "thieving" | "smithing";

export const SKILLS: Record<SkillId, { name: string; icon: string; blurb: string; attr: "health" | "grace" | "stamina" }> = {
  edge: { name: "Edge", icon: "⚔️", attr: "stamina", blurb: "One-handed blades and daggers. Trained by landing blows with them." },
  vigour: { name: "Vigour", icon: "💪", attr: "stamina", blurb: "Two-handed weapons — greatswords, spears and maces — and the power attack. Trained by landing them." },
  ward: { name: "Ward", icon: "🛡️", attr: "health", blurb: "Blocking and armour. Trained by turning blows on a shield or blade, and by being struck while armoured." },
  draw: { name: "Draw", icon: "🏹", attr: "stamina", blurb: "Archery. Trained by striking with arrows; the further the shot, the more you learn." },
  faith: { name: "Devotion", icon: "🔮", attr: "grace", blurb: "The rites of Orun — attack, mending and warding. Trained by casting. Raises your Grace." },
  vitality: { name: "Vitality", icon: "❤️", attr: "health", blurb: "Your life force. Trained by surviving hits." },
  agility: { name: "Agility", icon: "👟", attr: "stamina", blurb: "Running, jumping and wind. Trained by covering ground." },
  thieving: { name: "Thieving", icon: "🖐️", attr: "stamina", blurb: "Moving unseen, striking from the dark and picking locks. Trained by all three." },
  smithing: { name: "Smithing", icon: "🔨", attr: "health", blurb: "Improving arms and armour at an anvil with bars. Trained at the anvil." },
};
export const SKILL_ORDER: SkillId[] = ["edge", "vigour", "ward", "draw", "faith", "vitality", "agility", "thieving", "smithing"];

export interface Perk { id: string; skill: SkillId; name: string; req: number; desc: string; needs?: string }
export const PERKS: Perk[] = [
  { id: "edge_1", skill: "edge", name: "Keen Edge", req: 0, desc: "One-handed weapons deal 20% more damage." },
  { id: "edge_2", skill: "edge", name: "Bleeding Cuts", req: 30, desc: "Blade strikes open wounds that bleed for 3 seconds.", needs: "edge_1" },
  { id: "edge_3", skill: "edge", name: "Quick Hands", req: 50, desc: "One-handed attacks are 15% faster and cost no stamina.", needs: "edge_1" },
  { id: "vig_1", skill: "vigour", name: "Heavy Hand", req: 0, desc: "Two-handed weapons deal 20% more damage." },
  { id: "vig_2", skill: "vigour", name: "Sunder", req: 25, desc: "Power attacks always stagger, and cost 25% less stamina.", needs: "vig_1" },
  { id: "vig_3", skill: "vigour", name: "Crushing Blow", req: 50, desc: "Power attacks ignore half the target's armour.", needs: "vig_2" },
  { id: "ward_1", skill: "ward", name: "Shield Wall", req: 0, desc: "Blocking turns aside 20% more damage." },
  { id: "ward_2", skill: "ward", name: "Iron Skin", req: 20, desc: "Armour rating +25%.", needs: "ward_1" },
  { id: "ward_3", skill: "ward", name: "Shield Bash", req: 35, desc: "Attacking while blocking bashes: a stagger that costs little stamina.", needs: "ward_1" },
  { id: "draw_1", skill: "draw", name: "Steady Aim", req: 0, desc: "Bows deal 20% more damage." },
  { id: "draw_2", skill: "draw", name: "Eagle Eye", req: 20, desc: "Holding block while drawing zooms the view.", needs: "draw_1" },
  { id: "draw_3", skill: "draw", name: "Quick Draw", req: 40, desc: "Bows draw 30% faster.", needs: "draw_1" },
  { id: "faith_1", skill: "faith", name: "Orun's Focus", req: 0, desc: "Rites cost 20% less Grace." },
  { id: "faith_2", skill: "faith", name: "Wellspring", req: 25, desc: "Grace returns 50% faster.", needs: "faith_1" },
  { id: "faith_3", skill: "faith", name: "Kindled Wrath", req: 40, desc: "Attack rites deal 25% more damage.", needs: "faith_1" },
  { id: "vit_1", skill: "vitality", name: "Thick Hide", req: 0, desc: "+25 Health." },
  { id: "vit_2", skill: "vitality", name: "Second Wind", req: 30, desc: "Health returns twice as fast out of combat.", needs: "vit_1" },
  { id: "agi_1", skill: "agility", name: "Long Wind", req: 0, desc: "Sprinting costs 25% less stamina." },
  { id: "agi_2", skill: "agility", name: "Fleet", req: 25, desc: "Move 10% faster.", needs: "agi_1" },
  { id: "thv_1", skill: "thieving", name: "Silent Step", req: 0, desc: "You are 30% harder to notice while sneaking." },
  { id: "thv_2", skill: "thieving", name: "Sneak Strike", req: 20, desc: "Sneak attacks deal ×4 damage instead of ×2.", needs: "thv_1" },
  { id: "thv_3", skill: "thieving", name: "Light Fingers", req: 25, desc: "Locks are easier, and picks break half as often.", needs: "thv_1" },
  { id: "smith_1", skill: "smithing", name: "Ashforge Training", req: 0, desc: "Improving gear at an anvil gives twice the benefit." },
];

/** XP to go from level L to L+1 — gentle early, steep late (Skyrim's shape). */
export const skillXpFor = (level: number) => Math.round(28 * Math.pow(level, 1.55));
/** Skill-ups needed for the next character level. */
export const levelUpsFor = (level: number) => 6 + Math.floor(level * 1.2);

export interface SkillState { level: number; xp: number }

export class Progression {
  skills: Record<SkillId, SkillState>;
  level = 1;
  /** Skill-ups banked toward the next character level. */
  progress = 0;
  perkPoints = 0;
  perks = new Set<string>();
  pendingLevelUps = 0;
  onSkillUp: (s: SkillId, lvl: number) => void = () => {};
  onLevelUp: (lvl: number) => void = () => {};

  constructor() {
    this.skills = {} as Record<SkillId, SkillState>;
    for (const s of SKILL_ORDER) this.skills[s] = { level: 15, xp: 0 };
  }

  get(s: SkillId) { return this.skills[s].level; }
  has(p: string) { return this.perks.has(p); }

  train(s: SkillId, amount: number) {
    const st = this.skills[s];
    if (st.level >= 100) return;
    st.xp += amount;
    while (st.level < 100 && st.xp >= skillXpFor(st.level)) {
      st.xp -= skillXpFor(st.level);
      st.level++;
      this.onSkillUp(s, st.level);
      this.progress++;
      if (this.progress >= levelUpsFor(this.level)) {
        this.progress -= levelUpsFor(this.level);
        this.level++;
        this.perkPoints++;
        this.pendingLevelUps++;
        this.onLevelUp(this.level);
      }
    }
  }

  canTake(p: Perk) {
    return !this.perks.has(p.id) && this.perkPoints > 0 && this.get(p.skill) >= p.req && (!p.needs || this.perks.has(p.needs));
  }
  take(p: Perk) {
    if (!this.canTake(p)) return false;
    this.perks.add(p.id); this.perkPoints--;
    return true;
  }

  toJSON() {
    return { skills: this.skills, level: this.level, progress: this.progress, perkPoints: this.perkPoints, perks: [...this.perks], pendingLevelUps: this.pendingLevelUps };
  }
  load(d: ReturnType<Progression["toJSON"]>) {
    for (const s of SKILL_ORDER) if (d.skills[s]) this.skills[s] = d.skills[s];
    this.level = d.level; this.progress = d.progress; this.perkPoints = d.perkPoints;
    this.perks = new Set(d.perks); this.pendingLevelUps = d.pendingLevelUps ?? 0;
  }
}
