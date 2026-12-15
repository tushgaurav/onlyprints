// Order status vocabulary shared by customer pages and the admin.
export const statuses = ['placed', 'confirmed', 'printing', 'shipped', 'delivered', 'cancelled']

export const statusLabels = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  printing: 'Printing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const statusDescriptions = {
  placed: 'We’ve received your order and will review the model.',
  confirmed: 'Your model checks out. We’ll be in touch about payment.',
  printing: 'Your part is on the printer.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has been delivered.',
  cancelled: 'This order was cancelled.',
}

export const isStatus = (value) => statuses.includes(value)

// Admin vocabulary. The production line runs placed → delivered; cancelled is off the line.
// A button says statusActions[next]; its toast says statusDone[next].
export const productionLine = ['placed', 'confirmed', 'printing', 'shipped', 'delivered']

export const nextStatus = {
  placed: 'confirmed',
  confirmed: 'printing',
  printing: 'shipped',
  shipped: 'delivered',
}

export const statusActions = {
  placed: 'Move back to placed',
  confirmed: 'Confirm order',
  printing: 'Start printing',
  shipped: 'Mark shipped',
  delivered: 'Mark delivered',
  cancelled: 'Cancel order',
}

export const statusDone = {
  placed: 'Moved back to placed',
  confirmed: 'Order confirmed',
  printing: 'Printing started',
  shipped: 'Marked shipped',
  delivered: 'Marked delivered',
  cancelled: 'Order cancelled',
}
