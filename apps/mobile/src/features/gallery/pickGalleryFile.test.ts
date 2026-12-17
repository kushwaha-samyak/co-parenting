import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator } from "expo-image-manipulator";
import { pickGalleryFile, removePickerCopy } from "./pickGalleryFile";

jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
const mockDelete = jest.fn();
jest.mock("expo-file-system", () => ({
  Paths: { cache: { uri: "file:///cache/" } },
  File: class {
    exists = true;
    delete = mockDelete;
  },
}));
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: "jpeg" },
}));

const saveAsync = jest.fn();
const release = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(ImagePicker.requestCameraPermissionsAsync)
    .mockResolvedValue({ granted: true } as never);
  jest
    .mocked(ImagePicker.launchCameraAsync)
    .mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///cache/camera.jpg" }],
    } as never);
  jest.mocked(ImageManipulator.manipulate).mockReturnValue({
    renderAsync: async () => ({ saveAsync, release }),
    release,
  } as never);
  saveAsync.mockResolvedValue({ uri: "file:///cache/converted.jpg" });
});

test("taking a photo requests camera permission and prepares a JPEG for private upload", async () => {
  const picked = await pickGalleryFile("camera");
  expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(
    expect.objectContaining({ mediaTypes: ["images"], exif: false }),
  );
  expect(picked).toMatchObject({
    uri: "file:///cache/converted.jpg",
    name: "Photo.jpg",
    mimeType: "image/jpeg",
  });
  expect(saveAsync).toHaveBeenCalledWith({ format: "jpeg", compress: 0.9 });
  expect(release).toHaveBeenCalledTimes(2);
});

test("camera denial leaves the camera closed with a useful recovery message", async () => {
  jest
    .mocked(ImagePicker.requestCameraPermissionsAsync)
    .mockResolvedValue({ granted: false, canAskAgain: false } as never);
  await expect(pickGalleryFile("camera")).rejects.toThrow(
    "Camera access is off.",
  );
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
});

test("choosing from albums uses the system photo picker without camera access", async () => {
  jest
    .mocked(ImagePicker.launchImageLibraryAsync)
    .mockResolvedValue({
      canceled: false,
      assets: [
        { uri: "file:///cache/selected.heic", fileName: "Holiday.HEIC" },
      ],
    } as never);
  expect(await pickGalleryFile("photos")).toMatchObject({
    name: "Holiday.jpg",
    mimeType: "image/jpeg",
  });
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(
    expect.objectContaining({ mediaTypes: ["images"], allowsEditing: false }),
  );
  expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});

test.each(["camera", "photos"] as const)(
  "cancelling %s produces no upload asset",
  async (source) => {
    jest
      .mocked(ImagePicker.launchCameraAsync)
      .mockResolvedValue({ canceled: true, assets: null });
    jest
      .mocked(ImagePicker.launchImageLibraryAsync)
      .mockResolvedValue({ canceled: true, assets: null });
    expect(await pickGalleryFile(source)).toBeNull();
    expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
  },
);

test("a native failure does not expose paths or provider details", async () => {
  jest
    .mocked(ImagePicker.launchImageLibraryAsync)
    .mockRejectedValue(new Error("private/path/synthetic-marker"));
  await expect(pickGalleryFile("photos")).rejects.toThrow(
    "Photos could not be opened. Try again or choose a file.",
  );
});

test("the file picker restricts types and uses an owned readable cache copy", async () => {
  const asset = {
    uri: "file:///cache/plan.pdf",
    name: "plan.pdf",
    mimeType: "application/pdf",
    lastModified: 0,
  };
  jest
    .mocked(DocumentPicker.getDocumentAsync)
    .mockResolvedValue({ canceled: false, assets: [asset] });
  expect(await pickGalleryFile("files")).toEqual(asset);
  expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith({
    type: [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
    multiple: false,
    copyToCacheDirectory: true,
  });
  expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});

test("cache cleanup does not delete original user files or provider URIs", () => {
  removePickerCopy("file:///documents/original.jpg");
  removePickerCopy("content://photos/original");
  expect(mockDelete).not.toHaveBeenCalled();
  removePickerCopy("file:///cache/owned.jpg");
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

test("conversion failure releases the picked cache copy and native image handles", async () => {
  saveAsync.mockRejectedValueOnce(new Error("decode failed"));
  await expect(pickGalleryFile("camera")).rejects.toThrow(
    "The camera could not be opened.",
  );
  expect(release).toHaveBeenCalledTimes(2);
  expect(mockDelete).toHaveBeenCalledTimes(1);
});
