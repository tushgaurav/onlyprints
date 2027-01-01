import EmptyState from '../ui/EmptyState'

// Shown until the mailings migration has been applied (migrations are run by hand).
export default function NotSetUp() {
  return (
    <EmptyState title="Emails Aren’t Set Up Yet">
      The database doesn’t have the tables for this. Run <code>npm run db:migrate</code> against it, then reload this
      page.
    </EmptyState>
  )
}
