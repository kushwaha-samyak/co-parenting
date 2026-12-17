import { Directory, File, Paths } from "expo-file-system";
import { officeExtension } from "./format";

const viewAction = "android.intent.action.VIEW";
const grantReadAccess = 1;
// One reused private folder, so at most one opened copy exists at a time.
const folder = () => new Directory(Paths.cache, "opened-files");

/** Deletes the temporary copy that was handed to another app. */
export function clearOpenedCopy() {
  try {
    const opened = folder();
    if (opened.exists) opened.delete();
  } catch {
    // Best effort. The copy is in the app's private cache.
  }
}

/**
 * Android's browser cannot show Word or Excel files, so the phone's own app opens a
 * temporary copy with read access to that file only.
 */
export async function openOfficeFile(url: string, contentType: string) {
  clearOpenedCopy();
  folder().create({ intermediates: true });
  const copy = await File.downloadFileAsync(
    url,
    new File(folder(), `attachment.${officeExtension(contentType)}`),
  );
  // Loaded on use: app builds made before this library was added do not contain it.
  const { startActivityAsync } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("expo-intent-launcher") as typeof import("expo-intent-launcher");
  return () =>
    startActivityAsync(viewAction, {
      data: copy.contentUri,
      type: contentType,
      flags: grantReadAccess,
    });
}
