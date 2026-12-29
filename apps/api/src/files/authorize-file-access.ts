import type { FileAuthorizer } from '@eleansphere/be-core';
import { FILE_REF_TYPES, IMAGE_ROLE, isSiteImageKey } from '@klotilda/domain';

const SHOP_REF_TYPES: readonly string[] = Object.values(FILE_REF_TYPES);

/**
 * Every account is an administrator, and they share the photos: any of them uploads and deletes
 * any image of the shop, the gallery or the home page, whoever put it there. Photos are public. The
 * home page has a fixed set of places (`SITE_IMAGE_KEYS`), each a photo's `refId`.
 */
export const authorizeFileAccess: FileAuthorizer = ({
  action,
  req,
  file,
  refType,
  refId,
  role,
}) => {
  if (action === 'read' && file?.visibility === 'public') return true;
  if (!req.user) return false;
  if (action !== 'create') return true;
  if (refType === null || !SHOP_REF_TYPES.includes(refType) || role !== IMAGE_ROLE) return false;
  return refType !== FILE_REF_TYPES.siteImage || isSiteImageKey(refId);
};
