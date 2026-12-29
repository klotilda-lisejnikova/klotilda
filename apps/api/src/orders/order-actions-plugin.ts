import {
  createVerifyToken,
  HttpError,
  validateFields,
  ValidationError,
} from '@eleansphere/be-core';
import type { ProjectPlugin } from '@eleansphere/be-core';
import {
  availableActions,
  ORDER_ACTION_ROUTE,
  ORDER_ACTIONS,
  orderActionFields,
  orderEntity,
} from '@klotilda/domain';
import type { Order, OrderAction, OrderActionRequest, OrderState } from '@klotilda/domain';
import { asyncHandler } from '../http/async-handler';
import type { ModelRegistry } from '../models-registry';
import { announceOrderAction, applyOrderAction } from './take-order-action';

const NOT_FOUND = 404;
const CONFLICT = 409;

export interface OrderActionsPluginOptions {
  registry: ModelRegistry;
  jwtSecret: string;
  siteUrl: string;
}

function readActionRequest(body: unknown): OrderActionRequest {
  const request = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const issues = validateFields(orderActionFields, request, { mode: 'patch' });
  if (issues.length > 0) throw new ValidationError(issues);
  return request as OrderActionRequest;
}

/**
 * `POST /api/orders/:id/actions/:action` — the signed-in admin takes an order a step further
 * (`ORDER_ACTIONS`): the statuses move, a cancelled order's pieces go back in stock, the step is
 * written to the order's history and the customer is e-mailed about a step that has an e-mail
 * (`notify: false` to skip it).
 * Refused with 409 when the order isn't in a state the action fits. Answers the updated order.
 */
export function createOrderActionsPlugin(options: OrderActionsPluginOptions): ProjectPlugin {
  const { registry, jwtSecret, siteUrl } = options;
  return {
    registerRoutes(app, sequelize, _models, emailService) {
      app.post(
        ORDER_ACTION_ROUTE,
        createVerifyToken(jwtSecret),
        asyncHandler(async (req, res) => {
          const action = req.params.action as OrderAction;
          if (!ORDER_ACTIONS.includes(action)) throw new HttpError(NOT_FOUND, 'Unknown action');
          const request = readActionRequest(req.body);
          const orders = registry.get(orderEntity.config.name);

          const { order, event } = await sequelize.transaction(async (transaction) => {
            const row = await orders.findByPk(req.params.id, {
              lock: transaction.LOCK.UPDATE,
              transaction,
            });
            if (!row) throw new HttpError(NOT_FOUND, 'Order not found');
            const stored = row.toJSON() as Order;
            if (!availableActions(stored as OrderState).includes(action)) {
              throw new HttpError(CONFLICT, 'Tohle teď s objednávkou udělat nejde.');
            }

            const event = await applyOrderAction(registry, row, action, request, transaction);
            return { order: row, event };
          });

          // The e-mail goes after the change is saved; how it went is noted on the same line.
          const context = { registry, sequelize, emailService, jwtSecret, siteUrl };
          const notify = request.notify !== false;
          res.json(await announceOrderAction(context, order, action, event, notify));
        })
      );
    },
  };
}
