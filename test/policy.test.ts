import assert from "node:assert/strict";
import { test } from "node:test";
import { checkConfig, DEFAULTS, modelOverrides, reserveTokens, triggerTokens } from "../policy.ts";

const config = checkConfig("test", {
	thresholdTokens: 250_000,
	thresholdRatio: 0.8,
	keepRecentTokens: 20_000,
	backgroundTokens: 0,
	models: { "deepseek-v4-pro": 1_000_000, "grok-4.7": 500_000, small: 100_000 },
});

test("a million-token window triggers at the fixed limit", () => {
	assert.equal(triggerTokens(1_000_000, config), 250_000);
	assert.equal(reserveTokens(1_000_000, config), 750_000);
});

test("a window below the limit keeps the ratio's trigger", () => {
	assert.equal(triggerTokens(100_000, config), 80_000);
	assert.equal(reserveTokens(100_000, config), 20_000);
});

test("the ratio caps a window just above the limit", () => {
	// 0.8 × 300,000 = 240,000, below the 250,000 limit.
	assert.equal(triggerTokens(300_000, config), 240_000);
});

test("the override matches by model id, whatever the provider id", () => {
	const overrides = modelOverrides(config);
	assert.deepEqual(overrides["some-provider-thing-id/deepseek-v4-pro"], { reserveTokens: 750_000 });
	assert.deepEqual(overrides["another/deepseek-v4-pro"], { reserveTokens: 750_000 });
	assert.deepEqual(overrides["another/grok-4.7"], { reserveTokens: 250_000 });
	assert.equal(overrides["another/unlisted-model"], undefined);
});

test("a missing field keeps its default", () => {
	assert.deepEqual(checkConfig("test", {}), DEFAULTS);
});

test("a wrong config is refused whole", () => {
	assert.throws(() => checkConfig("test", { thresholdTokens: 0 }), /thresholdTokens/);
	assert.throws(() => checkConfig("test", { thresholdRatio: 2 }), /thresholdRatio/);
	assert.throws(() => checkConfig("test", { models: { m: -1 } }), /context window/);
	assert.throws(() => checkConfig("test", { nope: 1 }), /unknown field/);
	assert.throws(() => checkConfig("test", []), /JSON object/);
});
