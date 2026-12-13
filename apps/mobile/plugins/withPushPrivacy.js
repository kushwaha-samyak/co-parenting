const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

module.exports = function withPushPrivacy(config) {
  return withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app["meta-data"] ??= [];
    for (const name of [
      "firebase_messaging_auto_init_enabled",
      "firebase_analytics_collection_enabled",
    ]) {
      app["meta-data"] = app["meta-data"].filter(
        (entry) => entry.$["android:name"] !== name,
      );
      app["meta-data"].push({
        $: { "android:name": name, "android:value": "false" },
      });
    }
    return mod;
  });
};
