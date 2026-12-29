import { validateFields, ValidationError } from '@eleansphere/be-core';
import { deliveryAddressFields } from '@klotilda/domain';
import type { CheckoutRequest, ShippingKind } from '@klotilda/domain';

export interface DeliveryAddress {
  street: string | null;
  city: string | null;
  zip: string | null;
}

const NO_ADDRESS: DeliveryAddress = { street: null, city: null, zip: null };

/** The text without spaces around it; `null` when nothing is left, so a blank counts as missing. */
function trimmed(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

/**
 * The address the order keeps: the customer's, whole, when it is delivered (400 otherwise), and
 * none when it is picked up, whatever was sent.
 */
export function resolveDeliveryAddress(
  request: Pick<CheckoutRequest, keyof DeliveryAddress>,
  shippingKind: ShippingKind
): DeliveryAddress {
  if (shippingKind === 'pickup') return NO_ADDRESS;
  const address = {
    street: trimmed(request.street),
    city: trimmed(request.city),
    zip: trimmed(request.zip),
  };
  const issues = validateFields(deliveryAddressFields, address, { mode: 'create' });
  if (issues.length > 0) throw new ValidationError(issues);
  return address;
}
