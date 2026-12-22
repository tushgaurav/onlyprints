import 'server-only'
import { after } from 'next/server'
import { cancelOrder, OrderError } from './orders'
import { notifyOrderCancelled } from './customer-emails'

// For the server actions behind the customer's Cancel Order button
// (app/CancelOrder.js), which load the order in a way that proves it's theirs:
// cancels it, then emails the customer and the shop once the response is sent.
// Returns the panel's result: { ok: true, email } or { error }.
export async function cancelForCustomer(order, reason, userId) {
  try {
    if (await cancelOrder(order, reason, userId)) after(() => notifyOrderCancelled(order.reference))
    return { ok: true, email: order.email }
  } catch (error) {
    if (error instanceof OrderError) return { error: error.message }
    throw error
  }
}
