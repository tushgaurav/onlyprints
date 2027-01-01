// 16px line icons drawn for the admin. Decorative: always paired with a text label.
const paths = {
  overview: 'M2.5 12.5h11M4 12.5V8.5M7 12.5v-6M10 12.5V9M13 12.5V4.5',
  orders: 'M3.5 2.5h9v11l-2-1.2-2.5 1.2-2.5-1.2-2 1.2zM6 6h4M6 8.5h4',
  customers: 'M8 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 13.5c.6-2.3 2.6-3.5 5-3.5s4.4 1.2 5 3.5',
  products: 'M8 1.8 13.5 4.6v6.8L8 14.2 2.5 11.4V4.6zM2.5 4.6 8 7.4l5.5-2.8M8 7.4v6.8',
  catalog: 'M8 13.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 2.5v1.5M13.5 8H12',
  store: 'M2.5 6.5 3.5 3h9l1 3.5M2.5 6.5c0 1 .8 1.8 1.8 1.8S6 7.5 6 6.5c0 1 .9 1.8 2 1.8s2-.8 2-1.8c0 1 .8 1.8 1.8 1.8s1.7-.8 1.7-1.8M3.5 8v5.5h9V8',
  signout: 'M6.5 13.5h-3v-11h3M10.5 11l3-3-3-3M13.5 8H6.5',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM10.7 10.7 13.5 13.5',
  back: 'M10 3.5 5.5 8l4.5 4.5',
  chevron: 'M4.5 6.5 8 10l3.5-3.5',
  next: 'M6.5 4.5 10 8l-3.5 3.5',
  sidebar: 'M4 2.5h8A1.5 1.5 0 0 1 13.5 4v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5ZM6.5 2.5v11',
  updown: 'M5 6l3-3 3 3M5 10l3 3 3-3',
  up: 'M5 9.5 8 6.5l3 3',
  down: 'M5 6.5 8 9.5l3-3',
  download: 'M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10',
  upload: 'M8 10.5v-8M4.5 6 8 2.5 11.5 6M3 13.5h10',
  close: 'M4 4l8 8M12 4l-8 8',
  check: 'M3.5 8.5 6.5 11.5 12.5 4.5',
  alert: 'M8 5v3.5M8 11h.01M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z',
  mail: 'M2.5 4h11v8h-11zM2.5 4.5 8 8.5l5.5-4',
  send: 'M13.5 2.5 2.5 6.8l4.6 2.1 2.1 4.6zM13.5 2.5 7.1 8.9',
  bell: 'M4.2 11V7.2a3.8 3.8 0 0 1 7.6 0V11l1.2 1.3H3zM6.7 14h2.6',
  phone: 'M5 2.5H3.5a1 1 0 0 0-1 1C2.5 9 7 13.5 12.5 13.5a1 1 0 0 0 1-1V11l-2.5-1-1.2 1.2A7 7 0 0 1 4.8 6.2L6 5z',
  rotate: 'M3 8a5 5 0 1 0 1.5-3.5M3 2.5v2.5h2.5',
  link: 'M6.7 9.3a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.6.6M9.3 6.7a2.6 2.6 0 0 0-3.7 0L3.4 8.9a2.6 2.6 0 0 0 3.7 3.7l.6-.6',
  external: 'M9 2.5h4.5V7M13.5 2.5 8 8M11.5 9.5v4h-9v-9h4',
  brief: 'M4 2.5h5.5L12 5v8.5H4zM9.5 2.5V5H12M6 8h4M6 10.5h2.5',
  star: 'M8 2.2l1.75 3.6 3.95.55-2.85 2.8.7 3.95L8 11.25 4.45 13.1l.7-3.95-2.85-2.8 3.95-.55z',
}

export default function Icon({ name, size = 16, className }) {
  return (
    <svg
      className={'icon' + (className ? ' ' + className : '')}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  )
}
