import { Image, type ImageProps } from "expo-image";

// Private media must not survive sign-out in a shared native image cache.
export function PrivateImage(props: Omit<ImageProps, "cachePolicy">) {
  return <Image {...props} cachePolicy="none" />;
}
