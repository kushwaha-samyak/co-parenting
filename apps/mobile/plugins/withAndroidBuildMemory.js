const { withGradleProperties } = require("expo/config-plugins");

module.exports = function withAndroidBuildMemory(config) {
  return withGradleProperties(config, (mod) => {
    const properties = {
      "org.gradle.jvmargs":
        "-Xmx4096m -XX:MaxMetaspaceSize=1536m -XX:+ExitOnOutOfMemoryError -Dfile.encoding=UTF-8",
      "kotlin.daemon.jvmargs":
        "-Xmx2048m -XX:MaxMetaspaceSize=1024m -XX:+ExitOnOutOfMemoryError",
      "org.gradle.workers.max": "2",
    };
    mod.modResults = mod.modResults.filter(
      (entry) => !Object.hasOwn(properties, entry.key),
    );
    for (const [key, value] of Object.entries(properties)) {
      mod.modResults.push({ type: "property", key, value });
    }
    return mod;
  });
};
