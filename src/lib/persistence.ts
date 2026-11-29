import { SetupAnswersSchema, type SetupAnswers } from "@/setup/answers";
import { migrateModel } from "@/types/migrate";
import { ModelStateSchema, type ModelState } from "@/types/model";

/**
 * Keeps work between visits: the model and any in-progress setup answers are saved in this
 * browser's localStorage (validated on load), and the model can be saved to / opened from a
 * .json file. Storage may be unavailable (private mode, sandboxed frames): every call is safe.
 */

const MODEL_KEY = "finmodel.model.v3";
/** Earlier versions' keys, migrated on first load. */
const LEGACY_MODEL_KEYS = ["finmodel.model.v2"];
const SETUP_KEY = "finmodel.setup.v1";

function read(key: string): unknown {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return false; // not available (server, sandboxed frame): nothing was saved
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const saveModelLocally = (state: ModelState) => write(MODEL_KEY, { savedAt: Date.now(), state });
export const saveSetupLocally = (answers: SetupAnswers, step: number) => write(SETUP_KEY, { answers, step });

export function loadLocalModel(): ModelState | null {
  for (const key of [MODEL_KEY, ...LEGACY_MODEL_KEYS]) {
    const state = migrateModel((read(key) as { state?: unknown } | null)?.state);
    if (state) return state;
  }
  return null;
}

export function loadLocalSetup(): { answers: SetupAnswers; step: number } | null {
  const raw = read(SETUP_KEY) as { answers?: unknown; step?: unknown } | null;
  const parsed = SetupAnswersSchema.safeParse(raw?.answers);
  return parsed.success ? { answers: parsed.data, step: typeof raw?.step === "number" ? raw.step : 0 } : null;
}

export function clearLocal(): void {
  try {
    for (const key of [MODEL_KEY, ...LEGACY_MODEL_KEYS]) globalThis.localStorage?.removeItem(key);
    globalThis.localStorage?.removeItem(SETUP_KEY);
  } catch {
    // storage unavailable: nothing to clear
  }
}

/** A model file: versioned JSON that round-trips through ModelStateSchema. */
export function modelToFile(state: ModelState): Blob {
  return new Blob([JSON.stringify({ app: "finmodel", version: state.version, state }, null, 2)], { type: "application/json" });
}

export function modelFromFileText(text: string): { ok: true; state: ModelState } | { ok: false; error: string } {
  try {
    const json = JSON.parse(text) as { state?: unknown };
    const migrated = migrateModel(json.state ?? json); // older files are upgraded automatically
    if (migrated) return { ok: true, state: migrated };
    const parsed = ModelStateSchema.safeParse(json.state ?? json);
    if (parsed.success) return { ok: true, state: parsed.data };
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Not a valid model file (${issue.path.join(".")}: ${issue.message}).` };
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }
}
