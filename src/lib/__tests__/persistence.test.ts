import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { emptyAnswers } from "@/setup/defaults";
import {
  clearLocal, loadLocalModel, loadLocalSetup, modelFromFileText, modelToFile, saveModelLocally, saveSetupLocally,
} from "../persistence";

const store = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

describe("persistence", () => {
  beforeEach(() => { store.clear(); (globalThis as { localStorage?: unknown }).localStorage = fakeStorage; });
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

  it("round-trips the model and setup answers through browser storage", () => {
    expect(loadLocalModel()).toBeNull();
    saveModelLocally(DEFAULT_MODEL_STATE);
    expect(loadLocalModel()).toEqual(DEFAULT_MODEL_STATE);
    const a = emptyAnswers(new Date(2026, 0, 1));
    saveSetupLocally(a, 3);
    expect(loadLocalSetup()).toEqual({ answers: a, step: 3 });
    clearLocal();
    expect(loadLocalModel()).toBeNull();
  });

  it("ignores corrupt or outdated saved data", () => {
    store.set("finmodel.model.v2", "{not json");
    expect(loadLocalModel()).toBeNull();
    store.set("finmodel.model.v2", JSON.stringify({ state: { config: {} } }));
    expect(loadLocalModel()).toBeNull();
  });

  it("is safe when storage is unavailable", () => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(saveModelLocally(DEFAULT_MODEL_STATE)).toBe(false);
    expect(loadLocalModel()).toBeNull();
  });

  it("saves and opens model files, with clear errors for bad files", async () => {
    const text = await modelToFile(DEFAULT_MODEL_STATE).text();
    expect(modelFromFileText(text)).toEqual({ ok: true, state: DEFAULT_MODEL_STATE });
    expect(modelFromFileText("nope")).toEqual({ ok: false, error: "The file is not valid JSON." });
    const bad = modelFromFileText(JSON.stringify({ state: { ...DEFAULT_MODEL_STATE, config: { ...DEFAULT_MODEL_STATE.config, horizonYears: 9 } } }));
    expect(bad.ok).toBe(false);
  });
});
