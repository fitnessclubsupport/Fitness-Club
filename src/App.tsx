import { HashRouter, Routes, Route, Link } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import Home from './pages/Home'
import Register from './pages/Register'
import Login from './pages/Login'
import Account from './pages/Account'
import Pay from './pages/Pay'

function Header() {
  const { session } = useAuth()
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-800 bg-neutral-950/90 px-4 py-3 backdrop-blur">
      <Link to="/" className="font-extrabold tracking-tight">
        FC <span className="text-lime-400">WILSON GARDEN</span>
      </Link>
      <Link
        to={session ? '/account' : '/login'}
        className="rounded-full bg-lime-400 px-4 py-1.5 text-sm font-bold text-black"
      >
        {session ? 'My Account' : 'Login'}
      </Link>
    </header>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/account" element={<Account />} />
          <Route path="/pay" element={<Pay />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}
