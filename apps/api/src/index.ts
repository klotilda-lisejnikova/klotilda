import { createCore } from '@eleansphere/be-core';
import { buildAppConfig } from './app-config';
import { loadEnvFile, readEnvironment } from './env';
import { createModelReader } from './models-registry';
import { scheduleUnpaidOrdersCheck } from './orders/release-unpaid-orders';
import { revalidateWebsite } from './web/revalidate-web';

async function start(): Promise<void> {
  loadEnvFile();
  const environment = readEnvironment();
  const core = await createCore(buildAppConfig(environment));
  await core.listen();
  scheduleUnpaidOrdersCheck({
    registry: createModelReader(core.models),
    sequelize: core.sequelize,
    emailService: core.emailService,
    jwtSecret: environment.jwtSecret,
    siteUrl: environment.siteUrl,
    adminEmail: environment.adminEmail,
    onRestocked: () => revalidateWebsite(environment.webRevalidation),
  });
  console.info(`Klotilda API listening on port ${environment.port}`);
}

start().catch((err: unknown) => {
  console.error('Klotilda API failed to start:', err);
  process.exitCode = 1;
});
