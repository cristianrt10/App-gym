/** Events returned by server mutations so the UI can play notifications and animations. */
export type GameEvent =
  | { type: "xp"; amount: number; label: string }
  | { type: "attr_xp"; key: string; amount: number }
  | { type: "level_up"; level: number }
  | { type: "rank_up"; rank: string }
  | { type: "attribute_up"; key: string; level: number }
  | { type: "muscle_up"; muscle: string; level: number }
  | { type: "achievement"; code: string; title: string; xp: number }
  | { type: "pr"; exercise: string; detail: string }
  | { type: "mission"; title: string; xp: number }
  | { type: "info"; title: string; body: string };

export type ActionResult<T = undefined> =
  | { ok: true; events: GameEvent[]; data?: T }
  | { ok: false; error: string };
