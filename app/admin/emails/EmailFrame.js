// A rendered email, shown as an inbox would. The frame runs no scripts, and
// links in it open in a new tab.
export default function EmailFrame({ html, title, phone = false }) {
  const withBase = html.replace(/<head[^>]*>/i, '$&<base target="_blank">')
  return (
    <div className="mail-frame" data-phone={phone || undefined}>
      <iframe sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={withBase} title={title} />
    </div>
  )
}
