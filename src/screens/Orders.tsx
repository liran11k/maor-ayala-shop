import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { db, iso, type Order } from '../db'
import { blockedReason, fullDate } from '../hebrew'
import { Field, Screen, money, qtyText } from '../ui'

const STATUS = { open: 'פתוחה', ready: 'מוכנה', collected: 'נאספה' } as const
const NEXT: Record<Order['status'], Order['status']> = { open: 'ready', ready: 'collected', collected: 'open' }

const nextFriday = () => {
  const d = new Date()
  while (d.getDay() !== 5) d.setDate(d.getDate() + 1)
  return iso(d)
}

const blank = (): Order => ({
  customerName: '', phone: '', date: nextFriday(), time: '', lines: [{ productId: 0, qty: 1 }],
  notes: '', deposit: 0, status: 'open',
})

export function Orders() {
  const today = iso(new Date())
  const orders = useLiveQuery(() => db.orders.where('date').aboveOrEqual(today).sortBy('date'), [today])
  const products = useLiveQuery(() => db.products.orderBy('name').toArray(), [])
  const [edit, setEdit] = useState<Order | null>(null)
  const [err, setErr] = useState('')
  const dlg = useRef<HTMLDialogElement>(null)

  const open = (o: Order) => {
    setEdit(structuredClone(o))
    setErr('')
    dlg.current?.showModal()
  }
  const blocked = edit ? blockedReason(edit.date) : null

  const save = async () => {
    if (!edit) return
    if (!edit.customerName.trim()) return setErr('חסר שם לקוח')
    if (blocked) return setErr(`אי אפשר לקבוע הזמנה ל${blocked}`)
    const lines = edit.lines.filter((l) => l.productId && l.qty > 0)
    if (!lines.length) return setErr('צריך לבחור לפחות מוצר אחד')
    await db.orders.put({ ...edit, lines })
    dlg.current?.close()
  }

  const prod = (id: number) => products?.find((p) => p.id === id)
  const orderTotal = (o: Order) => o.lines.reduce((s, l) => s + (prod(l.productId)?.price ?? 0) * l.qty, 0)
  const days = [...new Set((orders ?? []).map((o) => o.date))]

  return (
    <Screen title="הזמנות" sub="הזמנות מהיום והלאה. לחיצה על הסטטוס מעבירה אותו לשלב הבא.">
      <div className="toolbar">
        <button className="btn primary" onClick={() => open(blank())}>הזמנה חדשה</button>
        <button className="btn" onClick={() => window.print()}>הדפסת רשימה לחנות</button>
      </div>
      <div className="print-only"><h2>הזמנות פתוחות</h2></div>
      {!days.length && <div className="panel empty">אין הזמנות פתוחות.</div>}
      {days.map((d) => (
        <div key={d}>
          <div className="day-head">{fullDate(d)}</div>
          <div className="panel">
            {orders!.filter((o) => o.date === d).map((o) => (
              <div className="row" key={o.id}>
                <div style={{ cursor: 'pointer' }} onClick={() => open(o)}>
                  <div className="main">{o.customerName} {o.time && <span className="muted">· {o.time}</span>}</div>
                  <div className="meta">{o.lines.map((l) => { const p = prod(l.productId); return p ? `${p.name} ${qtyText(p, l.qty)}` : '' }).join(' · ')}</div>
                  {o.notes && <div className="meta gold">{o.notes}</div>}
                </div>
                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                  <span className="num">{money(orderTotal(o))}</span>
                  {o.deposit > 0 && <span className="meta">מקדמה {money(o.deposit)}</span>}
                  <button className={'btn small no-print' + (o.status === 'ready' ? ' primary' : '')} onClick={() => db.orders.update(o.id!, { status: NEXT[o.status] })}>
                    {STATUS[o.status]}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <dialog className="modal" ref={dlg}>
        {edit && (
          <>
            <h3 className="screen-title" style={{ fontSize: 24 }}>{edit.id ? 'עריכת הזמנה' : 'הזמנה חדשה'}</h3>
            <div className="form">
              <Field label="שם הלקוח"><input value={edit.customerName} onChange={(e) => setEdit({ ...edit, customerName: e.target.value })} autoFocus /></Field>
              <Field label="טלפון"><input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
              <Field label="תאריך איסוף">
                <input type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} />
                <span className={blocked ? 'error' : 'gold'}>{blocked ? `${blocked}: החנות סגורה` : fullDate(edit.date)}</span>
              </Field>
              <Field label="שעה (לא חובה)"><input type="time" value={edit.time} onChange={(e) => setEdit({ ...edit, time: e.target.value })} /></Field>
              <Field label="מוצרים" full>
                <div className="lines">
                  {edit.lines.map((l, i) => (
                    <div className="line" key={i}>
                      <select value={l.productId} onChange={(e) => { const lines = [...edit.lines]; lines[i] = { ...l, productId: +e.target.value }; setEdit({ ...edit, lines }) }}>
                        <option value={0}>בחירת מוצר</option>
                        {products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <input type="number" step="0.5" value={l.qty} onChange={(e) => { const lines = [...edit.lines]; lines[i] = { ...l, qty: +e.target.value }; setEdit({ ...edit, lines }) }} />
                      <span className="muted">{prod(l.productId)?.unit === 'kg' ? 'ק"ג' : 'יח׳'}</span>
                    </div>
                  ))}
                  <button type="button" className="btn small ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setEdit({ ...edit, lines: [...edit.lines, { productId: 0, qty: 1 }] })}>+ עוד מוצר</button>
                </div>
              </Field>
              <Field label="טעם, מילוי, כיתוב" full><textarea rows={2} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
              <Field label="מקדמה (₪)"><input type="number" value={edit.deposit} onChange={(e) => setEdit({ ...edit, deposit: +e.target.value })} /></Field>
            </div>
            {err && <p className="error">{err}</p>}
            <div className="modal-actions">
              <button className="btn primary" onClick={save}>שמירה</button>
              <button className="btn ghost" onClick={() => dlg.current?.close()}>ביטול</button>
              {edit.id && <button className="btn ghost red" style={{ marginInlineStart: 'auto' }} onClick={async () => { if (confirm('למחוק את ההזמנה?')) { await db.orders.delete(edit.id!); dlg.current?.close() } }}>מחיקה</button>}
            </div>
          </>
        )}
      </dialog>
    </Screen>
  )
}
