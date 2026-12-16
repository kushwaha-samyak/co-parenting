const withAndroidBuildMemory = require("./withAndroidBuildMemory");
const app = require("../app.json");

type Property = { type: string; key?: string; value?: string };

test("generated Android builds have bounded Gradle/Kotlin memory and fail promptly on exhaustion", async () => {
  expect(app.expo.plugins).toContain("./plugins/withAndroidBuildMemory");
  const config = withAndroidBuildMemory({
    name: "Common Ground",
    slug: "co-parenting",
  });
  const initial: Property[] = [
    { type: "comment", value: "keep this comment" },
    { type: "property", key: "android.useAndroidX", value: "true" },
    {
      type: "property",
      key: "org.gradle.jvmargs",
      value: "-Xmx2048m -XX:MaxMetaspaceSize=512m",
    },
    {
      type: "property",
      key: "kotlin.daemon.jvmargs",
      value: "-Xmx1024m -XX:MaxMetaspaceSize=512m",
    },
    { type: "property", key: "org.gradle.workers.max", value: "8" },
  ];
  const apply = (modResults: Property[]) =>
    config.mods.android.gradleProperties({
      ...config,
      modRequest: {},
      modResults,
    });
  const first = await apply(initial);
  const second = await apply(first.modResults);
  const properties = second.modResults as Property[];
  expect(properties).toContainEqual(initial[0]);
  expect(properties).toContainEqual(initial[1]);
  let memoryBudget = 0;
  for (const key of ["org.gradle.jvmargs", "kotlin.daemon.jvmargs"]) {
    const entries = properties.filter((entry) => entry.key === key);
    expect(entries).toHaveLength(1);
    const value = entries[0].value!;
    const heap = Number(value.match(/-Xmx(\d+)m/)![1]);
    const metaspace = Number(value.match(/MaxMetaspaceSize=(\d+)m/)![1]);
    expect(metaspace).toBeGreaterThan(512);
    expect(value).toContain("-XX:+ExitOnOutOfMemoryError");
    expect(value).not.toContain("HeapDumpOnOutOfMemoryError");
    memoryBudget += heap + metaspace;
  }
  expect(memoryBudget).toBeLessThanOrEqual(9 * 1024);
  expect(
    properties.filter((entry) => entry.key === "org.gradle.workers.max"),
  ).toEqual([{ type: "property", key: "org.gradle.workers.max", value: "2" }]);
});
