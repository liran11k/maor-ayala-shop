import type { ReactNode } from 'react'
import type { Product } from './db'

export const money = (n: number) =>
  '₪' + n.toLocaleString('he-IL', { maximumFractionDigits: n % 1 ? 2 : 0 })

export const qtyText = (p: Pick<Product, 'unit'>, q: number) =>
  p.unit === 'kg' ? `${+q.toFixed(2)} ק"ג` : `${q} יח׳`

export function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      {label}
      {children}
    </label>
  )
}

export function Screen({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="screen-title">{title}</h2>
      {sub && <p className="screen-sub">{sub}</p>}
      {children}
    </section>
  )
}
