import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { CATEGORIES, KASHRUT, db, iso, type Product } from '../db'
import { Field, Screen, money, qtyText } from '../ui'

const DAIRY = { parve: 'פרווה', dairy: 'חלבי', 'chalav-israel': 'חלב ישראל' } as const

const blank = (): Product => ({
  name: '', category: CATEGORIES[0], unit: 'kg', price: 0, cost: 0, supplierId: 0,
  kashrut: [], dairy: 'parve', stock: 0, min: 0,
})

export function Products() {
  const products = useLiveQuery(() => db.products.orderBy('name').toArray(), [])
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), [])
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Product | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const soon = iso(new Date(Date.now() + 7 * 86400000))

  const open = (p: Product) => {
    setEdit({ ...p })
    dlg.current?.showModal()
  }
  const save = async () => {
    if (!edit?.name.trim()) return
    await db.products.put({ ...edit, supplierId: edit.supplierId || suppliers?.[0]?.id || 0 })
    dlg.current?.close()
  }
  const remove = async () => {
    if (edit?.id && confirm(`למחוק את "${edit.name}"?`)) {
      await db.products.delete(edit.id)
      dlg.current?.close()
    }
  }

  const list = (products ?? []).filter((p) => p.name.includes(q.trim()))
  const byCat = CATEGORIES.map((c) => [c, list.filter((p) => p.category === c)] as const).filter(([, ps]) => ps.length)
  const supplierName = (id: number) => suppliers?.find((s) => s.id === id)?.name ?? ''

  return (
    <Screen title="מוצרים ומלאי" sub="לחיצה על מוצר פותחת אותו לעריכה, גם לעדכון הכמות אחרי ספירה.">
      <div className="toolbar">
        <button className="btn primary" onClick={() => open(blank())}>מוצר חדש</button>
        <div className="field" style={{ flex: 1, maxWidth: 320 }}>
          <input placeholder="חיפוש מוצר" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {byCat.map(([cat, ps]) => (
        <div className="panel" key={cat}>
          <h3>{cat}</h3>
          {ps.map((p) => {
            const low = p.stock < p.min
            const expiring = p.expiry && p.expiry <= soon
            return (
              <div className="row" key={p.id} onClick={() => open(p)} style={{ cursor: 'pointer' }}>
                <div>
                  <div className="main">{p.name}</div>
                  <div className="chips">
                    <span className="chip">{DAIRY[p.dairy]}</span>
                    {p.kashrut.map((k) => <span className="chip gold" key={k}>{k}</span>)}
                    {expiring && <span className="chip warn">תוקף עד {p.expiry!.split('-').reverse().join('.')}</span>}
                  </div>
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div className={'num ' + (low ? 'red' : '')}>{qtyText(p, p.stock)}</div>
                  <div className="meta">{money(p.price)} {p.unit === 'kg' ? 'לק"ג' : 'ליח׳'} · {supplierName(p.supplierId)}</div>
                </div>
              </div>
            )
          })}
        </div>
      ))}

      <dialog className="modal" ref={dlg}>
        {edit && (
          <>
            <h3 className="screen-title" style={{ fontSize: 24 }}>{edit.id ? edit.name : 'מוצר חדש'}</h3>
            <div className="form">
              <Field label="שם המוצר" full><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></Field>
              <Field label="קטגוריה">
                <select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="נמכר לפי">
                <select value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value as Product['unit'] })}>
                  <option value="kg">משקל (ק"ג)</option>
                  <option value="unit">יחידה</option>
                </select>
              </Field>
              <Field label={`מחיר מכירה ${edit.unit === 'kg' ? 'לק"ג' : 'ליחידה'} (₪)`}><input type="number" value={edit.price} onChange={(e) => setEdit({ ...edit, price: +e.target.value })} /></Field>
              <Field label="מחיר קנייה (₪)"><input type="number" value={edit.cost} onChange={(e) => setEdit({ ...edit, cost: +e.target.value })} /></Field>
              <Field label="כמה יש עכשיו"><input type="number" step="0.1" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: +e.target.value })} /></Field>
              <Field label="להזמין כשיורד מתחת ל"><input type="number" step="0.1" value={edit.min} onChange={(e) => setEdit({ ...edit, min: +e.target.value })} /></Field>
              <Field label="ספק">
                <select value={edit.supplierId} onChange={(e) => setEdit({ ...edit, supplierId: +e.target.value })}>
                  {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label="תאריך תפוגה (לא חובה)"><input type="date" value={edit.expiry ?? ''} onChange={(e) => setEdit({ ...edit, expiry: e.target.value || undefined })} /></Field>
              <Field label="חלבי / פרווה">
                <select value={edit.dairy} onChange={(e) => setEdit({ ...edit, dairy: e.target.value as Product['dairy'] })}>
                  {Object.entries(DAIRY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="כשרות" full>
                <div className="chips" style={{ gap: 10 }}>
                  {KASHRUT.map((k) => {
                    const on = edit.kashrut.includes(k)
                    return (
                      <button key={k} type="button" className={'btn small' + (on ? ' primary' : '')}
                        onClick={() => setEdit({ ...edit, kashrut: on ? edit.kashrut.filter((x) => x !== k) : [...edit.kashrut, k] })}>
                        {k}
                      </button>
                    )
                  })}
                </div>
              </Field>
            </div>
            <div className="modal-actions">
              <button className="btn primary" onClick={save}>שמירה</button>
              <button className="btn ghost" onClick={() => dlg.current?.close()}>ביטול</button>
              {edit.id && <button className="btn ghost red" style={{ marginInlineStart: 'auto' }} onClick={remove}>מחיקה</button>}
            </div>
          </>
        )}
      </dialog>
    </Screen>
  )
}
