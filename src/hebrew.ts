import { HDate, HebrewCalendar, flags, type Event } from '@hebcal/core'

const NIKUD = /[֑-ׇ]/g
const clean = (s: string) => s.replace(NIKUD, '')

const parse = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

/** "יום שישי · ג׳ טבת תשפ״ז · 11.12.2026" */
export function fullDate(isoDate: string) {
  const d = parse(isoDate)
  const h = new HDate(d).renderGematriya(true)
  return `יום ${WEEKDAYS[d.getDay()]} · ${h} · ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

export function shortDate(isoDate: string) {
  const d = parse(isoDate)
  const h = new HDate(d).renderGematriya(true).split(' ').slice(0, 2).join(' ')
  return `${WEEKDAYS[d.getDay()]} ${h} (${d.getDate()}.${d.getMonth() + 1})`
}

const holidaysOn = (d: Date): Event[] =>
  HebrewCalendar.getHolidaysOnDate(new HDate(d), true) ?? []

/** null אם אפשר לקבוע הזמנה ביום הזה; אחרת הסיבה. */
export function blockedReason(isoDate: string): string | null {
  const d = parse(isoDate)
  if (d.getDay() === 6) return 'שבת'
  const chag = holidaysOn(d).find((e) => e.getFlags() & flags.CHAG)
  return chag ? clean(chag.render('he')) : null
}

/** החג הקרוב ב-21 הימים הבאים (רק חגים שמשפיעים על החנות). */
export function upcomingHoliday(from = new Date()): { name: string; days: number } | null {
  const end = new Date(from)
  end.setDate(end.getDate() + 21)
  const events = HebrewCalendar.calendar({
    start: from,
    end,
    il: true,
    noMinorFast: true,
    noModern: true,
    noSpecialShabbat: true,
    noRoshChodesh: true,
    mask: flags.CHAG | flags.EREV | flags.MINOR_HOLIDAY | flags.CHANUKAH_CANDLES,
  })
  const ev = events.find((e) => (e.getFlags() & (flags.CHAG | flags.EREV)) || /פורים|חנוכה|ט״ו בשבט/.test(clean(e.render('he'))))
  if (!ev) return null
  const days = Math.round((ev.getDate().greg().getTime() - new Date(from.toDateString()).getTime()) / 86400000)
  return { name: clean(ev.render('he')).replace(/:.*$/, ''), days }
}

export function todayLine() {
  const d = new Date()
  const h = new HDate(d).renderGematriya(true)
  return `יום ${WEEKDAYS[d.getDay()]} · ${h} · ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}
