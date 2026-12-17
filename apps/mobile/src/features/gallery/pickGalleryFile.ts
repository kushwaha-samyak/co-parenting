import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { officeFileTypes } from "./format";

export type UploadSource = "camera" | "photos" | "files";
export const supportedFileTypes: string[] = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  ...officeFileTypes,
];

export class FileSelectionError extends Error {}

export class CameraPermissionError extends FileSelectionError {
  constructor() {
    super(
      "Camera access is off. Allow it in Settings, or choose a photo or file instead.",
    );
  }
}

export function removePickerCopy(uri: string) {
  if (!uri.startsWith(Paths.cache.uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Cleanup is best effort when the OS has already reclaimed a cache file.
  }
}

export async function pickGalleryFile(source: UploadSource) {
  try {
    return await selectFile(source);
  } catch (error) {
    if (error instanceof CameraPermissionError) throw error;
    const messages = {
      camera:
        "The camera could not be opened. Try again or choose a photo or file.",
      photos: "Photos could not be opened. Try again or choose a file.",
      files: "Files could not be opened. Try again or choose a photo.",
    };
    throw new FileSelectionError(messages[source]);
  }
}

async function selectFile(source: UploadSource) {
  if (source === "files") {
    const result = await DocumentPicker.getDocumentAsync({
      type: [...supportedFileTypes],
      multiple: false,
      copyToCacheDirectory: true,
    });
    return result.canceled ? null : result.assets[0];
  }
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new CameraPermissionError();
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsMultipleSelection: false,
    allowsEditing: false,
    quality: 1,
    exif: false,
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  const asset = result.assets[0];
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    try {
      const image = await context.renderAsync();
      try {
        const jpeg = await image.saveAsync({
          format: SaveFormat.JPEG,
          compress: 0.9,
        });
        return {
          uri: jpeg.uri,
          name: `${asset.fileName?.replace(/\.[^.]+$/, "") || "Photo"}.jpg`,
          mimeType: "image/jpeg",
        };
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  } finally {
    removePickerCopy(asset.uri);
  }
}
