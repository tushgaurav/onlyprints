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
