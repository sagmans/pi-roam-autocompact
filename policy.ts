// The policy arithmetic, apart from Pi so it stays readable next to the same formula in
// the Pi CLI auto-compact extension.
//
// Pi Roam runs Durable's compaction policy, whose trigger is absolute in form:
//
//   blocking threshold = model contextWindow − reserveTokens
//
// so a fixed token limit is a reserve per model: `contextWindow − thresholdTokens`. A model with
// a smaller window keeps the ratio's trigger (`thresholdRatio` of its window), as the Pi CLI
// extension did, so a 200k model is not asked to compact at 250k.
//
// `modelOverrides` is keyed by Durable's exact `"provider/modelId"`, the provider being the
// model provider thing's id on this Pi. That id is a place's thing id, not a name, and it may
// change when a provider is made anew: the overrides are a lookup on the model id alone, so the
// configuration names models, never things.

import { readFileSync } from "node:fs";
import type { RunSettings } from "@earendil-works/pi-roam/v1/worker/harness";

/** A real config is a few lines per model. The limit keeps a wrong file out of memory. */
const MAX_CONFIG_BYTES = 1_000_000;

/** Durable's default reserve, kept for a model the configuration does not list. */
export const DEFAULT_RESERVE_TOKENS = 16_384;

/** The compaction policy this plugin gives: Durable's fields for the fixed trigger. */
export type AutoCompactConfig = {
	/** The hard token limit: compaction starts above it, whatever the model's window. */
	readonly thresholdTokens: number;
	/** A cap for small windows: the trigger is never above this share of the window. */
	readonly thresholdRatio: number;
	/** Approximate size of the recent context a summary keeps verbatim. */
	readonly keepRecentTokens: number;
	/**
	 * How far below the blocking threshold background compaction starts; `0` compacts at the
	 * threshold itself, blocking the turn, the hardest reading of the limit.
	 */
	readonly backgroundTokens: number;
	/** Each model's context window, by model id (`deepseek-v4-pro`), as its provider lists it. */
	readonly models: Readonly<Record<string, number>>;
};

/** What a missing or partial config leaves: a hard 250k trigger, no early background compaction. */
export const DEFAULTS: AutoCompactConfig = {
	thresholdTokens: 250_000,
	thresholdRatio: 0.8,
	keepRecentTokens: 20_000,
	backgroundTokens: 0,
	models: {},
};

/** A config file that cannot be trusted: nothing is applied then, and Pi keeps Durable's defaults. */
export class AutoCompactConfigError extends Error {
	constructor(path: string, reason: string, cause?: unknown) {
		super(`${path}: ${reason}`, cause === undefined ? undefined : { cause });
		this.name = "AutoCompactConfigError";
	}
}

/** The trigger for a model with `contextWindow`: the fixed limit, capped by the ratio for small windows. */
export function triggerTokens(contextWindow: number, config: AutoCompactConfig): number {
	if (!(contextWindow > 0)) return 0;
	return Math.min(config.thresholdTokens, Math.floor(contextWindow * config.thresholdRatio));
}

/** The reserve that puts a model's blocking threshold at its trigger. */
export function reserveTokens(contextWindow: number, config: AutoCompactConfig): number {
	return Math.max(0, contextWindow - triggerTokens(contextWindow, config));
}

/**
 * The per-model overrides: each model's reserve, found by the model id of Durable's
 * `"provider/modelId"` key. A lookup, not a stored record, so a provider thing id changing does
 * not stop it matching.
 */
export function modelOverrides(
	config: AutoCompactConfig,
): Readonly<Record<string, { readonly reserveTokens: number }>> {
	const empty: Record<string, { readonly reserveTokens: number }> = {};
	return new Proxy(empty, {
		get(target, key) {
			if (typeof key !== "string") return Reflect.get(target, key);
			const slash = key.lastIndexOf("/");
			const contextWindow = config.models[slash < 0 ? key : key.slice(slash + 1)];
			if (contextWindow === undefined) return undefined;
			return { reserveTokens: reserveTokens(contextWindow, config) };
		},
	});
}

/** The `compaction` field this plugin contributes to Durable's run settings. */
export function compactionSettings(config: AutoCompactConfig): NonNullable<RunSettings["compaction"]> {
	return {
		enabled: true,
		// A model not listed keeps Durable's default: late, but never a trigger below zero.
		reserveTokens: DEFAULT_RESERVE_TOKENS,
		keepRecentTokens: config.keepRecentTokens,
		backgroundTokens: config.backgroundTokens,
		modelOverrides: modelOverrides(config),
	};
}

/** Reads and checks the config at `path` (the plugin's `autocompact.json`); a missing file is {@link DEFAULTS}. */
export function loadConfig(path: string): AutoCompactConfig {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if ((error as { code?: string }).code === "ENOENT") return DEFAULTS;
		throw new AutoCompactConfigError(path, "cannot be read", error);
	}
	if (text.length > MAX_CONFIG_BYTES) throw new AutoCompactConfigError(path, "is too large");
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		throw new AutoCompactConfigError(path, "is not JSON", error);
	}
	return checkConfig(path, parsed);
}

/** `source` as a config, every field checked; throws {@link AutoCompactConfigError} on any doubt. */
export function checkConfig(path: string, source: unknown): AutoCompactConfig {
	if (typeof source !== "object" || source === null || Array.isArray(source)) {
		throw new AutoCompactConfigError(path, "must be a JSON object");
	}
	const object = source as Record<string, unknown>;
	const known = ["thresholdTokens", "thresholdRatio", "keepRecentTokens", "backgroundTokens", "models"];
	const unknown = Object.keys(object).find((key) => !known.includes(key));
	if (unknown !== undefined) throw new AutoCompactConfigError(path, `has an unknown field: ${unknown}`);
	const count = (key: string, fallback: number, min: number, max: number): number => {
		const value = object[key];
		if (value === undefined) return fallback;
		if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
			throw new AutoCompactConfigError(path, `${key} must be an integer from ${min} to ${max}`);
		}
		return value;
	};
	const ratio = object.thresholdRatio;
	if (ratio !== undefined && (typeof ratio !== "number" || !(ratio > 0 && ratio <= 1))) {
		throw new AutoCompactConfigError(path, "thresholdRatio must be above 0, and at most 1");
	}
	const models: Record<string, number> = {};
	const givenModels = object.models;
	if (givenModels !== undefined) {
		if (typeof givenModels !== "object" || givenModels === null || Array.isArray(givenModels)) {
			throw new AutoCompactConfigError(path, "models must be an object of model id to context window");
		}
		for (const [model, window] of Object.entries(givenModels)) {
			if (typeof window !== "number" || !Number.isSafeInteger(window) || window <= 0) {
				throw new AutoCompactConfigError(path, `the context window of ${model} must be a positive integer`);
			}
			models[model] = window;
		}
	}
	return {
		thresholdTokens: count("thresholdTokens", DEFAULTS.thresholdTokens, 1, Number.MAX_SAFE_INTEGER),
		thresholdRatio: ratio === undefined ? DEFAULTS.thresholdRatio : ratio,
		keepRecentTokens: count("keepRecentTokens", DEFAULTS.keepRecentTokens, 0, Number.MAX_SAFE_INTEGER),
		backgroundTokens: count("backgroundTokens", DEFAULTS.backgroundTokens, 0, Number.MAX_SAFE_INTEGER),
		models,
	};
}
