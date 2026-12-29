import { HttpError, REFRESH_TOKEN_MODEL_NAME } from '@eleansphere/be-core';
import type { RequestHandler } from 'express';
import type { ModelRegistry } from '../models-registry';

const UNAUTHORIZED = 401;
/** be-core's refresh route, matched as Express matches it: any letter case, a trailing slash. */
const REFRESH_PATH = /^\/api\/auth\/refresh\/?$/i;

/** When the sign-in behind a refresh token began; `undefined` for a token nobody issued. */
async function findSignInStart(
  registry: ModelRegistry,
  refreshToken: unknown
): Promise<Date | undefined> {
  if (typeof refreshToken !== 'string') return undefined;
  const RefreshToken = registry.get(REFRESH_TOKEN_MODEL_NAME);
  const [id = ''] = refreshToken.split('.');
  const token = await RefreshToken.findByPk(id);
  if (!token) return undefined;
  // Every rotation of one login shares a family; its first token is the login.
  return RefreshToken.min<Date, InstanceType<typeof RefreshToken>>('createdAt', {
    where: { familyId: token.get('familyId') },
  });
}

/**
 * Ends a sign-in `maxAgeMs` after its login, however often its refresh token was rotated since, so
 * a stolen token doesn't stay good for as long as it is kept in use. Refuses with be-core's own
 * answer for a bad token; everything else is left to the refresh route.
 */
export function createSessionCap(registry: ModelRegistry, maxAgeMs: number): RequestHandler {
  const refuseExpired = async (refreshToken: unknown) => {
    const startedAt = await findSignInStart(registry, refreshToken);
    if (startedAt && Date.now() - startedAt.getTime() > maxAgeMs) {
      throw new HttpError(UNAUTHORIZED, 'Invalid refresh token');
    }
  };
  return (req, _res, next) => {
    if (req.method !== 'POST' || !REFRESH_PATH.test(req.path)) return next();
    refuseExpired(req.body?.refreshToken).then(() => next(), next);
  };
}
