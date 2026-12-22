'use client'
import { useActionState } from 'react'
import CancelOrder from '../../../CancelOrder'
import { cancelOrderAction } from './actions'

// The cancel panel on a signed-in customer's order page.
// order: { reference, status, kind }.
export default function CancelPanel({ order }) {
  const [result, action] = useActionState(cancelOrderAction, null)
  return <CancelOrder order={order} action={action} result={result} />
}
