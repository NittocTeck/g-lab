import { ChevronRight } from 'lucide-react'
export function Back({ href = '#home', children = 'ホーム' }) {
  return <a className="back" href={href}><ChevronRight className="rotate-180" size={17} />{children}</a>
}
