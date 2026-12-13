const withPushPrivacy = require("./withPushPrivacy");

it("defers Firebase messaging and analytics while preserving unrelated native metadata", async () => {
  const config = withPushPrivacy({ name: "Common Ground", slug: "co-parenting" });
  const manifest = {
    manifest: {
      application: [{
        $: { "android:name": ".MainApplication" },
        "meta-data": [
          { $: { "android:name": "firebase_messaging_auto_init_enabled", "android:value": "true" } },
          { $: { "android:name": "existing.setting", "android:value": "keep" } },
        ],
      }],
    },
  };
  const apply = (modResults: typeof manifest) => config.mods.android.manifest({ ...config, modRequest: {}, modResults });
  const first = await apply(manifest);
  const second = await apply(first.modResults);
  expect(second.modResults.manifest.application[0]["meta-data"]).toEqual([
    { $: { "android:name": "existing.setting", "android:value": "keep" } },
    { $: { "android:name": "firebase_messaging_auto_init_enabled", "android:value": "false" } },
    { $: { "android:name": "firebase_analytics_collection_enabled", "android:value": "false" } },
  ]);
});
