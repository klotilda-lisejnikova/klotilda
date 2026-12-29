import { FilesClient } from '@eleansphere/entity-core';
import type { FileDto } from '@eleansphere/entity-core';
import { FILE_REF_TYPES, IMAGE_ROLE } from './constants';

/**
 * The home page's photos the admin may replace: the large one at the top and the one beside "O
 * mně". Each is a `File` (`refType` `SiteImage`, the key as its `refId`); without one the website
 * shows its own file.
 */
export const SITE_IMAGE_KEYS = ['hero', 'about'] as const;
export type SiteImageKey = (typeof SITE_IMAGE_KEYS)[number];

/** A photo to upload, as the file service takes it. */
type UploadedImage = Parameters<FilesClient['upload']>[0]['file'];

export const isSiteImageKey = (value: unknown): value is SiteImageKey =>
  (SITE_IMAGE_KEYS as readonly unknown[]).includes(value);

/** The photos in use, by their place on the home page; a place without one shows the default. */
export type SiteImages = Partial<Record<SiteImageKey, FileDto>>;

/** Reads, uploads and deletes the home page's photos through the API's file service. */
export class SiteImagesService {
  private readonly files: FilesClient;

  constructor(...client: ConstructorParameters<typeof FilesClient>) {
    this.files = new FilesClient(...client);
  }

  /**
   * The photo each place shows: the newest, should a replaced one still be there. Files come in
   * the order they were uploaded.
   */
  async current(): Promise<SiteImages> {
    const uploaded = await this.files.list({
      refType: FILE_REF_TYPES.siteImage,
      role: IMAGE_ROLE,
    });
    const known = uploaded.filter((file) => isSiteImageKey(file.refId));
    return Object.fromEntries(known.map((file) => [file.refId, file])) as SiteImages;
  }

  uploadImage(key: string, file: UploadedImage): Promise<FileDto> {
    return this.files.upload({
      file,
      refType: FILE_REF_TYPES.siteImage,
      refId: key,
      role: IMAGE_ROLE,
    });
  }

  deleteImage(fileId: string): Promise<void> {
    return this.files.remove(fileId);
  }
}
