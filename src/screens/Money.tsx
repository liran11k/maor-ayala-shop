import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { EXPENSE_CATEGORIES, db, iso } from '../db'
import { Screen, money } from '../ui'

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']

export function Money() {
  const now = new Date()
  const [ym, setYm] = useState(iso(now).slice(0, 7))
  const from = ym + '-01'
  const to = ym + '-31'
  const closes = useLiveQuery(() => db.closes.where('date').between(from, to, true, true).toArray(), [from])
  const expenses = useLiveQuery(() => db.expenses.where('date').between(from, to, true, true).reverse().sortBy('date'), [from])
  const monthCredit = useLiveQuery(async () => (await db.ledger.where('date').between(from, to, true, true).toArray()).filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0), [from])
  const customers = useLiveQuery(() => db.customers.toArray(), [])
  const ledger = useLiveQuery(() => db.ledger.toArray(), [])
  const [exp, setExp] = useState({ category: EXPENSE_CATEGORIES[0], amount: '', note: '' })

  const sales = (closes ?? []).reduce((s, c) => s + c.cash + c.card, 0) + (monthCredit ?? 0)
  const spent = (expenses ?? []).reduce((s, e) => s + e.amount, 0)
  const profit = sales - spent

  const debts = (customers ?? [])
    .map((c) => ({ c, bal: (ledger ?? []).filter((e) => e.customerId === c.id).reduce((s, e) => s + e.amount, 0) }))
    .filter((x) => x.bal > 0)
    .sort((a, b) => b.bal - a.bal)

  const addExpense = async () => {
    if (!(+exp.amount > 0)) return
    await db.expenses.add({ date: iso(new Date()), category: exp.category, amount: +exp.amount, note: exp.note })
    setExp({ ...exp, amount: '', note: '' })
  }

  const [y, m] = ym.split('-').map(Number)
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1)
    setYm(iso(d).slice(0, 7))
  }

  return (
    <Screen title="כסף" sub="הרווח מחושב כמכירות (מסגירות היום והקפות) פחות כל ההוצאות של החודש.">
      <div className="toolbar">
        <button className="btn small" onClick={() => shift(-1)}>→ חודש קודם</button>
        <strong style={{ fontSize: 22 }}>{MONTHS[m - 1]} {y}</strong>
        <button className="btn small" onClick={() => shift(1)}>חודש הבא ←</button>
      </div>
      <div className="stats">
        <div className="stat"><div className="label">מכירות</div><div className="value">{money(sales)}</div></div>
        <div className="stat"><div className="label">הוצאות</div><div className="value">{money(spent)}</div></div>
        <div className="stat" style={{ borderColor: 'var(--gold)' }}><div className="label">רווח</div><div className={'value ' + (profit >= 0 ? 'gold' : 'red')}>{money(profit)}</div></div>
      </div>

      <div className="panel">
        <h3>מי חייב לנו</h3>
        {!debts.length && <div className="empty">אף אחד לא חייב.</div>}
        {debts.map(({ c, bal }) => (
          <div className="row" key={c.id}>
            <span><span className="main">{c.name}</span> {c.phone && <span className="muted">· {c.phone}</span>}</span>
            <span className="num red">{money(bal)}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>הוצאות החודש</h3>
        <div className="line" style={{ gridTemplateColumns: '170px 140px 1fr auto', marginBottom: 10 }}>
          <div className="field"><select value={exp.category} onChange={(e) => setExp({ ...exp, category: e.target.value })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><input type="number" placeholder="סכום" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></div>
          <div className="field"><input placeholder="הערה (לא חובה)" value={exp.note} onChange={(e) => setExp({ ...exp, note: e.target.value })} /></div>
          <button className="btn" onClick={addExpense}>הוספה</button>
        </div>
        {expenses?.map((e) => (
          <div className="row" key={e.id}>
            <span>{e.category} {e.note && <span className="muted">· {e.note}</span>} <span className="muted">· {e.date.split('-').reverse().slice(0, 2).join('.')}</span></span>
            <span className="num">{money(e.amount)}</span>
          </div>
        ))}
      </div>
    </Screen>
  )
}

