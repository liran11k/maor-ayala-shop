import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, iso } from '../db'
import { fullDate } from '../hebrew'
import { Field, Screen, money } from '../ui'

export function Close() {
  const [date, setDate] = useState(iso(new Date()))
  const existing = useLiveQuery(() => db.closes.get(date), [date])
  const customers = useLiveQuery(() => db.customers.orderBy('name').toArray(), [])
  const todays = useLiveQuery(() => db.ledger.where('date').equals(date).toArray(), [date])
  const [cash, setCash] = useState('')
  const [card, setCard] = useState('')
  const [saved, setSaved] = useState(false)
  const [who, setWho] = useState('')
  const [amount, setAmount] = useState('')
  const [kind, setKind] = useState<'buy' | 'pay'>('buy')

  useEffect(() => {
    setCash(existing ? String(existing.cash) : '')
    setCard(existing ? String(existing.card) : '')
    setSaved(false)
  }, [existing, date])

  const save = async () => {
    await db.closes.put({ date, cash: +cash || 0, card: +card || 0 })
    setSaved(true)
  }

  const addCredit = async () => {
    const name = who.trim()
    if (!name || !(+amount > 0)) return
    let c = customers?.find((x) => x.name === name)
    const id = c?.id ?? (await db.customers.add({ name, phone: '' }))
    await db.ledger.add({ customerId: id as number, date, amount: kind === 'buy' ? +amount : -amount, note: kind === 'buy' ? 'קנייה בהקפה' : 'תשלום' })
    setWho('')
    setAmount('')
  }

  const name = (id: number) => customers?.find((c) => c.id === id)?.name ?? ''
  const creditToday = (todays ?? []).filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const total = (+cash || 0) + (+card || 0) + creditToday

  return (
    <Screen title="סגירת יום" sub="בסוף יום מכירות: מעתיקים את הסכומים מדוח הקופה הרושמת, ורושמים את ההקפות מהדף.">
      <div className="panel">
        <div className="form">
          <Field label="יום">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <span className="gold">{fullDate(date)}</span>
          </Field>
          <div />
          <Field label="מזומן (₪)"><input type="number" value={cash} onChange={(e) => { setCash(e.target.value); setSaved(false) }} /></Field>
          <Field label="אשראי (₪)"><input type="number" value={card} onChange={(e) => { setCard(e.target.value); setSaved(false) }} /></Field>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <span>סה"כ מכירות היום, כולל הקפות</span>
          <span className="num" style={{ fontSize: 26 }}>{money(total)}</span>
        </div>
        <div className="modal-actions" style={{ marginTop: 8 }}>
          <button className="btn primary" onClick={save}>{existing ? 'עדכון' : 'סגירת היום'}</button>
          {saved && <span className="green" style={{ alignSelf: 'center' }}>נשמר</span>}
        </div>
      </div>

      <div className="panel">
        <h3>הקפות ותשלומי חוב היום</h3>
        <div className="line" style={{ gridTemplateColumns: '1fr 140px 170px auto', marginBottom: 10 }}>
          <div className="field">
            <input list="customers" placeholder="שם הלקוח" value={who} onChange={(e) => setWho(e.target.value)} />
            <datalist id="customers">{customers?.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          </div>
          <div className="field"><input type="number" placeholder="סכום" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div className="field">
            <select value={kind} onChange={(e) => setKind(e.target.value as 'buy' | 'pay')}>
              <option value="buy">קנה בהקפה</option>
              <option value="pay">שילם חוב</option>
            </select>
          </div>
          <button className="btn" onClick={addCredit}>הוספה</button>
        </div>
        {!todays?.length && <div className="empty">אין הקפות ביום הזה.</div>}
        {todays?.map((e) => (
          <div className="row" key={e.id}>
            <span>{name(e.customerId)} <span className="muted">· {e.note}</span></span>
            <span className={'num ' + (e.amount > 0 ? 'red' : 'green')}>{money(Math.abs(e.amount))}</span>
          </div>
        ))}
      </div>
    </Screen>
  )
}
