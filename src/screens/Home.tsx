import { useLiveQuery } from 'dexie-react-hooks'
import { db, iso } from '../db'
import { upcomingHoliday } from '../hebrew'
import { money } from '../ui'
import type { Route } from '../App'
import { exportBackup, importBackup, lastBackup } from '../backup'

export function Home({ go }: { go: (r: Route) => void }) {
  const today = iso(new Date())
  const lowCount = useLiveQuery(async () => (await db.products.toArray()).filter((p) => p.stock < p.min).length, [])
  const openOrders = useLiveQuery(() => db.orders.where('date').aboveOrEqual(today).filter((o) => o.status !== 'collected').count(), [today])
  const debt = useLiveQuery(async () => (await db.ledger.toArray()).reduce((s, e) => s + e.amount, 0), [])
  const closedToday = useLiveQuery(() => db.closes.get(today), [today])
  const holiday = upcomingHoliday()
  const backupAt = lastBackup()
  const backupOld = !backupAt || Date.now() - backupAt.getTime() > 7 * 86400000

  return (
    <>
      {holiday && (
        <div className="banner">
          <span>
            <strong>{holiday.name}</strong> {holiday.days === 0 ? 'היום' : holiday.days === 1 ? 'מחר' : `בעוד ${holiday.days} ימים`}. כדאי לבדוק מה להזמין מהספקים.
          </span>
          <button className="btn small" onClick={() => go('reorder')}>מה להזמין</button>
        </div>
      )}

      <div className="tiles">
        <button className="tile" onClick={() => go('reorder')}>
          <h2>מה להזמין</h2>
          {lowCount ? <span className="badge">{lowCount} מוצרים חסרים</span> : <span className="badge ok">הכול במלאי</span>}
          <span className="hint">רשימה לכל ספק, מוכנה להדפסה</span>
        </button>
        <button className="tile" onClick={() => go('orders')}>
          <h2>הזמנות</h2>
          <span className="badge ok">{openOrders ?? 0} פתוחות</span>
          <span className="hint">יומן הזמנות לפי תאריך</span>
        </button>
        <button className="tile" onClick={() => go('close')}>
          <h2>סגירת יום</h2>
          {closedToday ? <span className="badge ok">נסגר היום</span> : <span className="badge">עוד לא נסגר</span>}
          <span className="hint">מזומן, אשראי והקפות</span>
        </button>
        <button className="tile" onClick={() => go('products')}>
          <h2>מוצרים ומלאי</h2>
          <span className="hint">מחירים, כשרות וכמויות</span>
        </button>
        <button className="tile" onClick={() => go('money')}>
          <h2>כסף</h2>
          <span className="badge">{money(debt ?? 0)} בהקפה</span>
          <span className="hint">רווח החודש, הוצאות וחובות</span>
        </button>
        <div className="tile" style={{ cursor: 'default' }}>
          <h2>גיבוי</h2>
          {backupOld ? <span className="badge">כדאי לגבות</span> : <span className="badge ok">גובה לאחרונה</span>}
          <span style={{ display: 'flex', gap: 10 }}>
            <button className="btn small" onClick={exportBackup}>שמירת גיבוי</button>
            <label className="btn small ghost">
              שחזור
              <input type="file" accept=".json" hidden onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
            </label>
          </span>
        </div>
      </div>
      <p className="footer-note">אבטיפוס עם נתוני דוגמה · הכול נשמר רק במחשב הזה</p>
    </>
  )
}
