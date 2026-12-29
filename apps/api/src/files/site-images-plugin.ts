import { attachFiles, FILE_MODEL_NAME } from '@eleansphere/be-core';
import type { ProjectPlugin, StorageAdapter } from '@eleansphere/be-core';
import { FILE_REF_TYPES, IMAGE_ROLE, SITE_IMAGE_KEYS, SITE_IMAGES_PATH } from '@klotilda/domain';
import { asyncHandler } from '../http/async-handler';
import type { ModelRegistry } from '../models-registry';

const IMAGES_KEY = 'images';

/**
 * `GET /api/site-images` — public. The home page's photos, oldest first within a place; the file
 * service lists files only to a signed-in admin, and these belong to no row that could carry them.
 */
export function createSiteImagesPlugin({
  registry,
  storage,
}: {
  registry: ModelRegistry;
  storage: StorageAdapter;
}): ProjectPlugin {
  const listPhotos = async () => {
    const places = await attachFiles(
      registry.get(FILE_MODEL_NAME),
      storage,
      FILE_REF_TYPES.siteImage,
      SITE_IMAGE_KEYS.map((key) => ({ id: key as string, toJSON: () => ({}) })),
      { role: IMAGE_ROLE, as: IMAGES_KEY }
    );
    return places.flatMap((place) => place[IMAGES_KEY] as unknown[]);
  };

  return {
    registerRoutes(app) {
      app.get(
        SITE_IMAGES_PATH,
        asyncHandler(async (_req, res) => {
          res.json({ data: await listPhotos() });
        })
      );
    },
  };
}
