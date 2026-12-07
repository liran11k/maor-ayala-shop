import Dexie, { type EntityTable } from 'dexie'

export type SaleUnit = 'kg' | 'unit'
export type DairyType = 'parve' | 'dairy' | 'chalav-israel'

export interface Supplier {
  id?: number
  name: string
  phone: string
  method: string // טלפון / וואטסאפ / אתר
}

export interface Product {
  id?: number
  name: string
  category: string
  unit: SaleUnit
  price: number // ₪ לק"ג או ליחידה
  cost: number // מחיר קנייה ₪ לק"ג או ליחידה
  supplierId: number
  kashrut: string[]
  dairy: DairyType
  stock: number // ק"ג או יחידות
  min: number // כמות מינימום
  expiry?: string // YYYY-MM-DD
}

export interface OrderLine {
  productId: number
  qty: number
}

export interface Order {
  id?: number
  customerName: string
  phone: string
  date: string // YYYY-MM-DD
  time: string
  lines: OrderLine[]
  notes: string // טעם, מילוי, כיתוב
  deposit: number
  status: 'open' | 'ready' | 'collected'
}

export interface DailyClose {
  date: string // YYYY-MM-DD, primary key
  cash: number
  card: number
}

export interface Expense {
  id?: number
  date: string
  category: string
  amount: number
  note: string
}

export interface Customer {
  id?: number
  name: string
  phone: string
}

// + קנייה בהקפה, − תשלום
export interface LedgerEntry {
  id?: number
  customerId: number
  date: string
  amount: number
  note: string
}

export const db = new Dexie('maor-ayala-shop') as Dexie & {
  suppliers: EntityTable<Supplier, 'id'>
  products: EntityTable<Product, 'id'>
  orders: EntityTable<Order, 'id'>
  closes: EntityTable<DailyClose, 'date'>
  expenses: EntityTable<Expense, 'id'>
  customers: EntityTable<Customer, 'id'>
  ledger: EntityTable<LedgerEntry, 'id'>
}

db.version(1).stores({
  suppliers: '++id, name',
  products: '++id, name, category, supplierId',
  orders: '++id, date, status',
  closes: 'date',
  expenses: '++id, date, category',
  customers: '++id, name',
  ledger: '++id, customerId, date',
})

export const CATEGORIES = ['פיצוחים', 'ממתקים ושוקולד', 'עוגות', 'עוגיות ומאפים', 'חלות', 'משקאות', 'תימני', 'אריזות']
export const KASHRUT = ['בד"ץ העדה החרדית', 'הרב לנדא', 'איגוד הרבנים']
export const EXPENSE_CATEGORIES = ['ספק', 'שכירות', 'חשמל', 'אריזות', 'אחר']

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** נתוני דוגמה לאבטיפוס. יוחלפו ברשימה האמיתית של החנות. */
export async function seedIfEmpty() {
  if ((await db.products.count()) > 0) return
  const today = new Date()
  await db.transaction('rw', [db.suppliers, db.products, db.orders, db.closes, db.expenses, db.customers, db.ledger], async () => {
    const [s1, s2, s3, s4] = (await db.suppliers.bulkAdd(
      [
        { name: 'פיצוחי הגליל', phone: '04-6000000', method: 'טלפון' },
        { name: 'מתוקים בע"מ', phone: '03-5000000', method: 'וואטסאפ' },
        { name: 'מאפיית השבת', phone: '02-5000000', method: 'טלפון' },
        { name: 'אריזות המרכז', phone: '03-9000000', method: 'אתר' },
      ],
      { allKeys: true },
    )) as number[]
    const E = KASHRUT[0], L = KASHRUT[1], A = KASHRUT[2]
    const exp = (n: number) => iso(addDays(today, n))
    await db.products.bulkAdd([
      { name: 'קשיו קלוי', category: 'פיצוחים', unit: 'kg', price: 89, cost: 58, supplierId: s1, kashrut: [E], dairy: 'parve', stock: 1.5, min: 3, expiry: exp(90) },
      { name: 'שקדים טבעיים', category: 'פיצוחים', unit: 'kg', price: 69, cost: 44, supplierId: s1, kashrut: [E, L], dairy: 'parve', stock: 6, min: 3, expiry: exp(120) },
      { name: 'גרעינים שחורים', category: 'פיצוחים', unit: 'kg', price: 34, cost: 19, supplierId: s1, kashrut: [L], dairy: 'parve', stock: 2, min: 4, expiry: exp(60) },
      { name: 'פיסטוק חלבי', category: 'פיצוחים', unit: 'kg', price: 120, cost: 82, supplierId: s1, kashrut: [E], dairy: 'parve', stock: 4, min: 2, expiry: exp(5) },
      { name: 'שוקולד חלב ישראל', category: 'ממתקים ושוקולד', unit: 'unit', price: 9, cost: 5.5, supplierId: s2, kashrut: [E], dairy: 'chalav-israel', stock: 40, min: 24 },
      { name: 'סוכריות גומי', category: 'ממתקים ושוקולד', unit: 'kg', price: 45, cost: 26, supplierId: s2, kashrut: [A], dairy: 'parve', stock: 1, min: 2, expiry: exp(150) },
      { name: 'עוגת שמרים', category: 'עוגות', unit: 'unit', price: 35, cost: 21, supplierId: s3, kashrut: [L], dairy: 'parve', stock: 6, min: 8, expiry: exp(3) },
      { name: 'חלה מתוקה', category: 'חלות', unit: 'unit', price: 14, cost: 8, supplierId: s3, kashrut: [E], dairy: 'parve', stock: 20, min: 30, expiry: exp(2) },
      { name: 'ג׳חנון', category: 'תימני', unit: 'unit', price: 6, cost: 3.2, supplierId: s3, kashrut: [L], dairy: 'parve', stock: 50, min: 40 },
      { name: 'שקיות נייר', category: 'אריזות', unit: 'unit', price: 0, cost: 0.4, supplierId: s4, kashrut: [], dairy: 'parve', stock: 150, min: 200 },
    ])
    const [c1, c2, c3] = (await db.customers.bulkAdd(
      [
        { name: 'משפחת כהן', phone: '052-0000001' },
        { name: 'ישיבת אור התורה', phone: '02-0000002' },
        { name: 'רחל לוי', phone: '053-0000003' },
      ],
      { allKeys: true },
    )) as number[]
    await db.ledger.bulkAdd([
      { customerId: c1, date: exp(-7), amount: 240, note: 'קנייה בהקפה' },
      { customerId: c1, date: exp(-3), amount: -100, note: 'תשלום' },
      { customerId: c2, date: exp(-10), amount: 860, note: 'מגשים לשבת' },
      { customerId: c3, date: exp(-2), amount: 75, note: 'קנייה בהקפה' },
    ])
    // ימי פעילות אחרונים: חמישי ושישי
    for (let i = 1; i <= 35; i++) {
      const d = addDays(today, -i)
      const wd = d.getDay()
      if (wd === 4 || wd === 5) {
        const base = wd === 5 ? 6200 : 3800
        await db.closes.put({ date: iso(d), cash: Math.round(base * (0.5 + Math.random() * 0.2)), card: Math.round(base * (0.4 + Math.random() * 0.2)) })
      }
    }
    const m = (n: number) => iso(addDays(today, -n))
    await db.expenses.bulkAdd([
      { date: m(20), category: 'שכירות', amount: 4500, note: '' },
      { date: m(12), category: 'חשמל', amount: 620, note: '' },
      { date: m(9), category: 'ספק', amount: 5400, note: 'פיצוחי הגליל' },
      { date: m(8), category: 'ספק', amount: 3100, note: 'מאפיית השבת' },
      { date: m(2), category: 'ספק', amount: 2200, note: 'מתוקים בע"מ' },
    ])
    const nextWd = (target: number) => {
      const d = new Date(today)
      while (d.getDay() !== target) d.setDate(d.getDate() + 1)
      return iso(d)
    }
    const [, , , , , , cake, challah] = await db.products.toCollection().primaryKeys()
    await db.orders.bulkAdd([
      { customerName: 'משפחת כהן', phone: '052-0000001', date: nextWd(5), time: '11:00', lines: [{ productId: challah as number, qty: 4 }], notes: '', deposit: 0, status: 'open' },
      { customerName: 'ישיבת אור התורה', phone: '02-0000002', date: nextWd(4), time: '17:00', lines: [{ productId: cake as number, qty: 10 }, { productId: challah as number, qty: 20 }], notes: 'מגש גדול לקידוש', deposit: 200, status: 'open' },
      { customerName: 'רחל לוי', phone: '053-0000003', date: nextWd(5), time: '10:30', lines: [{ productId: cake as number, qty: 1 }], notes: 'טעם שוקולד, כיתוב: מזל טוב לחיים', deposit: 0, status: 'open' },
    ])
  })
}
