/**
 * Shared state between the DOM (stages, scroll triggers, drag) and the WebGL key scene.
 * A plain module singleton: the scene reads it every frame, React subscribes for the HUD.
 */

import type { StandardStatus } from '@keyholder/analyzer';

/**
 * Who holds a contract's main role, as the signer orbit draws it.
 * `keys`: `required` of `total` signers lit. `locked`: signers that cannot reach the threshold.
 * `contract`: one node, another contract. `none`: no role holder found.
 */
export interface OrbitSet {
  holder: 'keys' | 'locked' | 'contract' | 'none';
  required: number;
  total: number;
  /** The code cannot be replaced: the cage closes and no signature reaches the key. */
  sealed: boolean;
}

/** Facts the scene draws. All of it comes from one recorded analyzer report. */
export interface SceneData {
  /** Signers needed / signers on the role holder's account. */
  required: number;
  total: number;
  /** Exported functions, in spec order. */
  fns: { name: string; privileged: boolean; upgrade: boolean }[];
  /** Host call the upgrade path reaches, e.g. `update_current_contract_wasm`. */
  upgradeHostCall: string | null;
  /** Role holder, shortened (GC2M…6RFA), and its storage key. */
  holder: { short: string; role: string } | null;
  standards: { id: string; label: string; status: StandardStatus }[];
  /** False when the report found a call that replaces the code. */
  sealed: boolean;
}

/** `hero` is the default; `story` and `outro` take over while their section is on screen. */
export type StageId = 'hero' | 'story' | 'outro';
type Listener = () => void;

export interface DragInput {
  /** Horizontal pixels dragged since the scene last read it. */
  dx: number;
  /** Vertical pixels dragged (mouse only, touch keeps vertical scroll). */
  dy: number;
  active: boolean;
  /** Set once the visitor drags a stage, so the hint can settle quietly. */
  interacted: boolean;
}

class SceneBus {
  /** 0 = hero orbit, 1 = bytecode, 2 = keys, 3 = standards, 4 = outro finale. */
  chapter = 0;
  active: StageId = 'hero';
  stages = new Map<StageId, HTMLElement>();
  /** 'idle' until the scene draws its first frame; 'failed' keeps the SVG fallback. */
  status: 'idle' | 'ready' | 'failed' = 'idle';
  drag: DragInput = { dx: 0, dy: 0, active: false, interacted: false };
  /** Pointer position in [-1, 1], for a small parallax tilt. */
  pointer = { x: 0, y: 0 };
  /** Continuous 0..1 progress through the ScrollStory section for subtle scroll-linked orbit. */
  storyProgress = 0;
  /** Set by SmoothScroll when Lenis runs; used for HUD jumps. `offset` is in px. */
  scrollTo: ((target: HTMLElement, offset: number) => void) | null = null;
  /** Index of the example contract the hero orbit shows; null = the scene's own contract. */
  preview: number | null = null;
  /** The orbit for `preview`. Only the hero stage draws it; the story always reads its own contract. */
  previewSet: OrbitSet | null = null;
  private on = { story: false, outro: false };
  private storyChapter = 1;
  private listeners = new Set<Listener>();

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private emit() {
    for (const fn of this.listeners) fn();
  }

  /** The later stage wins when two sections are on screen at once. */
  private resolve() {
    const active: StageId = this.on.outro ? 'outro' : this.on.story ? 'story' : 'hero';
    const chapter = active === 'outro' ? 4 : active === 'story' ? Math.max(1, this.storyChapter) : 0;
    if (active === this.active && chapter === this.chapter) return;
    this.active = active;
    this.chapter = chapter;
    this.emit();
  }

  /** Called by the story's scroll triggers: which read (1–3) is at the reading line. */
  setChapter(n: number) {
    this.storyChapter = Math.min(3, Math.max(1, n));
    this.resolve();
  }

  setStageOn(id: Exclude<StageId, 'hero'>, on: boolean) {
    this.on[id] = on;
    if (id === 'story' && on && this.storyChapter < 1) this.storyChapter = 1;
    this.resolve();
  }

  setPreview(index: number | null, set: OrbitSet | null) {
    if (this.preview === index) return;
    this.preview = index;
    this.previewSet = set;
    this.emit();
  }

  setDragActive(active: boolean) {
    const changed = this.drag.active !== active || (active && !this.drag.interacted);
    this.drag.active = active;
    if (active) this.drag.interacted = true;
    if (changed) this.emit();
  }

  setStatus(s: SceneBus['status']) {
    if (this.status === s) return;
    this.status = s;
    this.emit();
  }

  registerStage(id: StageId, el: HTMLElement) {
    this.stages.set(id, el);
    return () => {
      if (this.stages.get(id) === el) this.stages.delete(id);
    };
  }
}

export const sceneBus = new SceneBus();
