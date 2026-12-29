import type { PaginatedResponse } from '@eleansphere/entity-core';
import type { GalleryItemWithImages } from '@klotilda/domain';
import { services } from './api';

export type GalleryPage = PaginatedResponse<GalleryItemWithImages>;

/** The whole gallery, both rows, as the gallery page lists it and the form places a picture by. */
export const GALLERY_QUERY_KEY = ['gallery'];

export function fetchGallery(): Promise<GalleryPage> {
  return services.gallery.getAll() as Promise<GalleryPage>;
}
