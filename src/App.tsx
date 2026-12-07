import { useEffect, useState } from 'react'
import { seedIfEmpty } from './db'
import { todayLine } from './hebrew'
import { Close } from './screens/Close'
import { Home } from './screens/Home'
import { Money } from './screens/Money'
import { Orders } from './screens/Orders'
import { Products } from './screens/Products'
import { Reorder } from './screens/Reorder'

export type Route = 'home' | 'products' | 'reorder' | 'orders' | 'close' | 'money'

const SCREENS: Record<Exclude<Route, 'home'>, () => React.JSX.Element> = {
  products: Products,
  reorder: Reorder,
  orders: Orders,
  close: Close,
  money: Money,
}

const readRoute = (): Route => (location.hash.slice(1) as Route) || 'home'

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    seedIfEmpty().then(() => setReady(true))
    const onHash = () => setRoute(readRoute())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const go = (r: Route) => {
    location.hash = r === 'home' ? '' : r
    scrollTo(0, 0)
  }
  const Current = route === 'home' ? null : SCREENS[route]

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="brand-mark">מ״א</div>
          <div>
            <h1>החנות של מאור ואילה</h1>
            <div className="date">{todayLine()}</div>
          </div>
        </div>
        {route !== 'home' && <button className="back" onClick={() => go('home')}>חזרה למסך הראשי</button>}
      </header>
      {ready && (Current ? <Current /> : <Home go={go} />)}
    </div>
  )
}
