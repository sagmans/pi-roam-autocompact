// The plugin on a session's worker: it gives Durable's compaction policy for the whole session.
//
// `HarnessSettings` is the harness's registry of Durable's run settings (`pi:harness`, "What runs
// where"): each top-level field has one owner. This plugin owns `compaction` and nothing else, so
// every conversation of every session where the plugin is on compacts at the fixed token limit,
// unless the conversation has a compaction of its own (the sessions plugin's `setCompaction`,
// which beats the harness's policy field by field).
//
// Automatic compaction is Durable's own: it runs before a request when the context is over the
// blocking threshold, or in the background below it, and a blocking one is owned by the
// generation that needed it, so the run continues by itself once the summary is in. A compaction
// task also survives a restart: the session's start pass resumes it. Nothing here has to
// implement that resume.

import { pluginFile } from "@earendil-works/chord/plugins";
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { HarnessSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { compactionSettings, loadConfig } from "./policy.ts";

export default defineFacet((_host, self) => {
	// `pluginFile`, not `import.meta.url`: a facet is evaluated as a script, so it has no module of its own.
	const config = loadConfig(pluginFile("autocompact.json"));
	self.contribute(HarnessSettings, { compaction: compactionSettings(config) });
});
