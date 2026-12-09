// Typed access to the image manifest written by scripts/optimize-images.mjs.
import manifest from '@/generated/image-manifest.json';

export type ImageVariant = { src: string; width: number };
export type ImageEntry = {
  width: number;
  height: number;
  alt: string;
  fallback: ImageVariant;
  avif: ImageVariant[];
  webp: ImageVariant[];
};

const images = manifest as Record<string, ImageEntry>;

export function getImage(id: string | null | undefined): ImageEntry | undefined {
  return id ? images[id] : undefined;
}

export function hasImage(id: string | null | undefined): boolean {
  return Boolean(id && images[id]);
}

export function srcSet(variants: ImageVariant[]): string {
  return variants.map((v) => `${v.src} ${v.width}w`).join(', ');
}
