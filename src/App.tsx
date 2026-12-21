import { HashRouter, Routes, Route, Link } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import Home from './pages/Home'
import Register from './pages/Register'
import Login from './pages/Login'
import Account from './pages/Account'
import Pay from './pages/Pay'
import Admin from './pages/Admin'
import Gate from './pages/Gate'
import CheckIn from './pages/CheckIn'
import AdminAttendance from './pages/AdminAttendance'
import Member from './pages/Member'
import Workout from './pages/Workout'
import Profile from './pages/Profile'
import AdminMember from './pages/AdminMember'
import AdminWorkouts from './pages/AdminWorkouts'

function Header() {
  const { session, profile } = useAuth()
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-800 bg-neutral-950/90 px-4 py-3 backdrop-blur">
      <Link to="/" className="font-extrabold tracking-tight">
        FC <span className="text-lime-400">WILSON GARDEN</span>
      </Link>
      <div className="flex items-center gap-2">
        {profile?.role === 'admin' && (
          <Link to="/admin" className="rounded-full border border-neutral-700 px-3 py-1.5 text-sm font-bold">
            Admin
          </Link>
        )}
        <Link
          to={session ? '/account' : '/login'}
          className="rounded-full bg-lime-400 px-4 py-1.5 text-sm font-bold text-black"
        >
          {session ? 'My Account' : 'Login'}
        </Link>
      </div>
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
          <Route path="/member" element={<Member />} />
          <Route path="/workout/:slug" element={<Workout />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/checkin" element={<CheckIn />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/gate" element={<Gate />} />
          <Route path="/admin/attendance" element={<AdminAttendance />} />
          <Route path="/admin/member/:id" element={<AdminMember />} />
          <Route path="/admin/workouts" element={<AdminWorkouts />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}
