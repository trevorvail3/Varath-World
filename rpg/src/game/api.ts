/** The narrow surface content (dialogue, quests) is allowed to touch. */
import type { SkillId } from "./stats.ts";

export interface GameAPI {
  flag(k: string): boolean;
  setFlag(k: string, v?: boolean): void;
  give(id: string, n?: number, silent?: boolean): void;
  take(id: string, n?: number): boolean;
  count(id: string): number;
  stage(q: string): number;
  setStage(q: string, s: number): void;
  done(q: string): boolean;
  complete(q: string): void;
  notify(text: string): void;
  openShop(npc: string): void;
  rest(hours: number): void;
  playerLevel(): number;
  train(skill: SkillId, xp: number): void;
  rep(faction: string, n: number): void;
  learn(spell: string): void;
  hostile(npcOrGroup: string): void;
  startBounty(): void;
  bountyStatus(): string | null;
  claimBounty(): boolean;
}

export interface DialogueOption {
  text: string;
  next?: string;
  /** Close the conversation after acting. */
  end?: boolean;
  cond?: (g: GameAPI) => boolean;
  act?: (g: GameAPI) => void;
}
export interface DialogueNode { text: string | ((g: GameAPI) => string); options: DialogueOption[] }
export type Dialogue = Record<string, DialogueNode> & { start: DialogueNode };
