import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, iso, type Product } from '../db'
import { fullDate } from '../hebrew'
import { Screen, money, qtyText } from '../ui'

/** כמות מוצעת: להשלים עד פעמיים המינימום, מעוגל לנוחות. */
export const suggest = (p: Product) => {
  const need = Math.max(p.min * 2 - p.stock, p.min)
  return p.unit === 'kg' ? Math.ceil(need * 2) / 2 : Math.ceil(need)
}

export function Reorder() {
  const products = useLiveQuery(() => db.products.toArray(), [])
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), [])
  const [qty, setQty] = useState<Record<number, number>>({})
  const [done, setDone] = useState<Record<number, boolean>>({})

  const low = (products ?? []).filter((p) => p.stock < p.min)
  const groups = (suppliers ?? []).map((s) => ({ s, items: low.filter((p) => p.supplierId === s.id) })).filter((g) => g.items.length)
  const q = (p: Product) => qty[p.id!] ?? suggest(p)

  const received = async (supplierId: number) => {
    const items = groups.find((g) => g.s.id === supplierId)!.items
    if (!confirm('לעדכן שהסחורה הגיעה? הכמויות יתווספו למלאי והסכום יירשם כהוצאה.')) return
    let total = 0
    await db.transaction('rw', db.products, db.expenses, async () => {
      for (const p of items) {
        total += q(p) * p.cost
        await db.products.update(p.id!, { stock: +(p.stock + q(p)).toFixed(2) })
      }
      await db.expenses.add({ date: iso(new Date()), category: 'ספק', amount: Math.round(total), note: suppliers!.find((s) => s.id === supplierId)!.name })
    })
    setDone({ ...done, [supplierId]: true })
  }

  return (
    <Screen title="מה להזמין" sub="מוצרים שירדו מתחת לכמות המינימום, לפי ספק. אפשר לשנות כמויות לפני ההדפסה.">
      <div className="toolbar">
        <button className="btn primary" onClick={() => window.print()} disabled={!groups.length}>הדפסה</button>
      </div>
      <div className="print-only"><h2>רשימת הזמנה לספקים · {fullDate(iso(new Date()))}</h2></div>
      {!groups.length && <div className="panel empty">אין מה להזמין כרגע. כל המוצרים מעל המינימום.</div>}
      {groups.map(({ s, items }) => {
        const total = items.reduce((sum, p) => sum + q(p) * p.cost, 0)
        return (
          <div className="panel" key={s.id}>
            <div className="row" style={{ paddingTop: 0 }}>
              <div>
                <h3 style={{ margin: 0 }}>{s.name}</h3>
                <div className="meta">{s.method} · {s.phone}</div>
              </div>
              <div className="no-print">
                {done[s.id!] ? <span className="chip gold">התקבל ונכנס למלאי</span> : <button className="btn small" onClick={() => received(s.id!)}>הסחורה הגיעה</button>}
              </div>
            </div>
            {items.map((p) => (
              <div className="row" key={p.id}>
                <div>
                  <div className="main">{p.name}</div>
                  <div className="meta">יש {qtyText(p, p.stock)} · מינימום {qtyText(p, p.min)}</div>
                </div>
                <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <input className="no-print" type="number" step={p.unit === 'kg' ? 0.5 : 1} style={{ width: 100 }} value={q(p)}
                    onChange={(e) => setQty({ ...qty, [p.id!]: +e.target.value })} />
                  <span className="print-only num">{q(p)}</span>
                  <span>{p.unit === 'kg' ? 'ק"ג' : 'יח׳'}</span>
                </div>
              </div>
            ))}
            <div className="row"><span className="muted">עלות משוערת</span><span className="num">{money(Math.round(total))}</span></div>
          </div>
        )
      })}
    </Screen>
  )
}
