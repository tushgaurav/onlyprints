import { cookies } from 'next/headers'
import '@fontsource-variable/archivo/wdth.css'
import { Sidebar, SidebarClose, SidebarInset, SidebarProvider, SidebarTrigger } from './shell/Sidebar'
import WorkspaceSwitcher from './shell/WorkspaceSwitcher'
import NavMain from './shell/NavMain'
import NavUser from './shell/NavUser'
import Breadcrumbs from './shell/Breadcrumbs'
import { SIDEBAR_COOKIE, THEME_COOKIE, THEMES } from './shell/state'
import Toaster from './ui/Toaster'
import { requireAdmin } from '@/lib/session'
import { waitingCount } from '@/lib/admin-data'
import './ui/ui.css'
import './admin.css'

export const metadata = {
  title: { default: 'OnlyPrints Admin', template: '%s - OnlyPrints Admin' },
  robots: { index: false },
}

// Guard #1 of several: every admin page, server action and route handler also
// checks the role itself, because layouts don't wrap actions or route handlers.
export default async function AdminLayout({ children }) {
  const session = await requireAdmin()
  const [waiting, cookieStore] = await Promise.all([waitingCount(), cookies()])
  const collapsed = cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'
  const savedTheme = cookieStore.get(THEME_COOKIE)?.value
  const theme = THEMES.includes(savedTheme) ? savedTheme : 'system'
  const user = { name: session.user.name, email: session.user.email, image: session.user.image ?? null }
  return (
    <SidebarProvider defaultCollapsed={collapsed} defaultTheme={theme}>
      <a className="skip-link" href="#admin-main">
        Skip to Content
      </a>
      <Sidebar>
        <div className="side-head">
          <WorkspaceSwitcher />
          <SidebarClose />
        </div>
        <div className="side-body">
          <NavMain waiting={waiting} />
        </div>
        <div className="side-foot">
          <NavUser user={user} />
        </div>
      </Sidebar>
      <SidebarInset>
        <header className="inset-bar">
          <SidebarTrigger />
          <span className="inset-sep" aria-hidden="true" />
          <Breadcrumbs />
        </header>
        <main className="sheet" id="admin-main" tabIndex={-1}>
          {children}
        </main>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  )
}
