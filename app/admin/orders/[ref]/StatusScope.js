'use client'
import { createContext, use, useOptimistic } from 'react'
import StatusTag from '../../ui/StatusTag'

// Holds the order's status for the whole job sheet, so the header tag and the
// production line update the instant a status button is pressed (optimistic),
// then settle on the server's value once the page revalidates. kind picks the
// status words (print order or project request).
const JobStatus = createContext(null)

export function StatusScope({ status, kind, children }) {
  const [shown, setShown] = useOptimistic(status)
  return <JobStatus value={{ status, kind, shown, setShown }}>{children}</JobStatus>
}

export const useJobStatus = () => use(JobStatus)

export function LiveStatusTag(props) {
  const { shown, kind } = useJobStatus()
  return <StatusTag status={shown} kind={kind} {...props} />
}
