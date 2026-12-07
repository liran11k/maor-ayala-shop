import { db, iso } from './db'

const KEY = 'last-backup'

export const lastBackup = () => {
  const v = localStorage.getItem(KEY)
  return v ? new Date(v) : null
}

export async function exportBackup() {
  const data: Record<string, unknown[]> = {}
  for (const t of db.tables) data[t.name] = await t.toArray()
  const blob = new Blob([JSON.stringify({ version: 1, at: new Date().toISOString(), data })], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `גיבוי-חנות-${iso(new Date())}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  localStorage.setItem(KEY, new Date().toISOString())
}

export async function importBackup(file: File) {
  const parsed = JSON.parse(await file.text())
  if (!parsed?.data) throw new Error('קובץ גיבוי לא תקין')
  if (!confirm('השחזור יחליף את כל המידע במחשב הזה במידע מהגיבוי. להמשיך?')) return
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear()
      if (parsed.data[t.name]) await t.bulkAdd(parsed.data[t.name])
    }
  })
}
