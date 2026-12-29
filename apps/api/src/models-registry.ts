import type { CoreInstance, ProjectPlugin, Sequelize } from '@eleansphere/be-core';

export type ModelClass = CoreInstance['models'][string];

type Transaction = Awaited<ReturnType<Sequelize['transaction']>>;

/** Finds the models by name. */
export interface ModelReader {
  /** A registered model, e.g. `get('File')`; throws for one that doesn't exist (yet). */
  get(name: string): ModelClass;
}

export interface ModelRegistry extends ModelReader {
  /** Registers with `createCore` to receive the models once they exist. */
  plugin: ProjectPlugin;
}

/** Reads the models of a core that is already built. */
export function createModelReader(models: CoreInstance['models']): ModelReader {
  return {
    get(name) {
      const model = models[name];
      if (!model) throw new Error(`Model "${name}" is not registered`);
      return model;
    },
  };
}

/**
 * The row of a table that holds just one (the first, should there be more). `share` keeps it from
 * changing until the transaction ends.
 */
export const findOnlyRow = (
  registry: ModelReader,
  name: string,
  transaction?: Transaction,
  { share = false } = {}
) =>
  registry.get(name).findOne({
    order: [
      ['createdAt', 'ASC'],
      ['id', 'ASC'],
    ],
    transaction,
    ...(share && transaction ? { lock: transaction.LOCK.SHARE } : {}),
  });

/**
 * The models `createCore` builds, for configuration callbacks that run per request — CRUD `enrich`
 * and `beforeDelete`, the file authorizer — but have to be declared before the models exist.
 */
export function createModelRegistry(): ModelRegistry {
  let models: CoreInstance['models'] | undefined;
  return {
    plugin: {
      registerRoutes: (_app, _sequelize, registeredModels) => {
        models = registeredModels;
      },
    },
    get(name) {
      const model = models?.[name];
      if (!model) throw new Error(`Model "${name}" is not registered (yet)`);
      return model;
    },
  };
}
