// The plugin on a real session's worker (`testHarness`, as a third party tests it: only `/v1*` imports):
// the harness's run settings carry the fixed-token compaction policy this plugin gives.

import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { HarnessSettings } from "@earendil-works/pi-roam/v1/worker/harness";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let h: TestHarness;
let copy: string;
beforeEach(async () => {
	// A test server loads plugins from folders that hold no node_modules (a plugin folder with an install inside
	// overlaps the built-in plugins it contains), so the plugin is copied beside them without its dependencies.
	copy = await mkdtemp(join(tmpdir(), "pi-roam-autocompact-under-test-"));
	await cp(ROOT, copy, { recursive: true, filter: (source) => !source.includes("node_modules") });
	t = await testServer({ plugins: [copy, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [copy] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
		await rm(copy, { recursive: true, force: true });
	}
});

it("gives the session's harness the fixed-token compaction policy", async () => {
	const settings = (await h.host.registry(HarnessSettings, context)).value;
	const compaction = settings.compaction;
	assert.equal(compaction?.enabled, true);
	assert.equal(compaction?.backgroundTokens, 0);
	assert.equal(compaction?.keepRecentTokens, 20_000);
	// The general reserve stays Durable's default for a model the config does not list.
	assert.equal(compaction?.reserveTokens, 16_384);
	// The override matches by model id: the provider part of Durable's key is ignored.
	assert.deepEqual(compaction?.modelOverrides?.["any-provider/deepseek-v4-pro"], { reserveTokens: 750_000 });
	assert.deepEqual(compaction?.modelOverrides?.["any-provider/grok-4.7"], { reserveTokens: 250_000 });
	assert.equal(compaction?.modelOverrides?.["any-provider/unlisted-model"], undefined);
});
