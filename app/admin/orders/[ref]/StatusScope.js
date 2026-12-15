'use client'
import { createContext, use, useOptimistic } from 'react'
import StatusTag from '../../ui/StatusTag'

// Holds the order's status for the whole job sheet, so the header tag and the
// production line update the instant a status button is pressed (optimistic),
// then settle on the server's value once the page revalidates.
const JobStatus = createContext(null)

export function StatusScope({ status, children }) {
  const [shown, setShown] = useOptimistic(status)
  return <JobStatus value={{ status, shown, setShown }}>{children}</JobStatus>
}

export const useJobStatus = () => use(JobStatus)

export function LiveStatusTag(props) {
  const { shown } = useJobStatus()
  return <StatusTag status={shown} {...props} />
}
