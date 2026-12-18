// Shared by the layout (server) and the sidebar (client), so it can't live in a
// 'use client' module: the server would get a reference instead of the value.

// Remembers whether the desktop sidebar is collapsed to icons. Read by the
// layout so the first paint already has the right width.
export const SIDEBAR_COOKIE = 'admin_sidebar'

// Below this width the sidebar is an off-canvas sheet opened from the top bar.
export const MOBILE_QUERY = '(max-width: 900px)'

export const SIDEBAR_ID = 'admin-sidebar'
