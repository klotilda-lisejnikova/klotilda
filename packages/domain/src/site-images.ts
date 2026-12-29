import { FilesClient } from '@eleansphere/entity-core';
import type { FileDto } from '@eleansphere/entity-core';
import { FILE_REF_TYPES, IMAGE_ROLE } from './constants';

/**
 * The home page's photos the admin sets: the large one at the top, the one beside "O mně" and two
 * from the workshop below it. Each is a `File` (`refType` `SiteImage`, the key as its `refId`).
 */
export const SITE_IMAGE_KEYS = ['hero', 'about', 'workshop1', 'workshop2'] as const;
/** Where anyone reads them; the file service lists files only to a signed-in admin. */
export const SITE_IMAGES_PATH = '/api/site-images';
export type SiteImageKey = (typeof SITE_IMAGE_KEYS)[number];

/** The photos the website has no file of its own for: without an uploaded one there is none. */
export const OPTIONAL_SITE_IMAGES: readonly SiteImageKey[] = ['workshop1', 'workshop2'];

/** A photo to upload, as the file service takes it. */
type UploadedImage = Parameters<FilesClient['upload']>[0]['file'];

export const isSiteImageKey = (value: unknown): value is SiteImageKey =>
  (SITE_IMAGE_KEYS as readonly unknown[]).includes(value);

/** The photos in use, by their place on the home page. */
export type SiteImages = Partial<Record<SiteImageKey, FileDto>>;

/** Reads the home page's photos; uploads and deletes them through the API's file service. */
export class SiteImagesService extends FilesClient {
  /**
   * The photo each place shows: the newest, should a replaced one still be there. Files come in
   * the order they were uploaded.
   */
  async current(): Promise<SiteImages> {
    const { data: uploaded } = await this.getJson<{ data: FileDto[] }>(SITE_IMAGES_PATH);
    const known = uploaded.filter((file) => isSiteImageKey(file.refId));
    return Object.fromEntries(known.map((file) => [file.refId, file])) as SiteImages;
  }

  uploadImage(key: string, file: UploadedImage): Promise<FileDto> {
    return this.upload({
      file,
      refType: FILE_REF_TYPES.siteImage,
      refId: key,
      role: IMAGE_ROLE,
    });
  }

  deleteImage(fileId: string): Promise<void> {
    return this.remove(fileId);
  }
}
