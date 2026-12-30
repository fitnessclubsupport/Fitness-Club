import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Link, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import InstallPrompt from './components/InstallPrompt'
import { SplashGate } from './components/Dumbbell'
import Home from './pages/Home'
import Register from './pages/Register'
import Login from './pages/Login'
import Account from './pages/Account'
import Pay from './pages/Pay'
import Renew from './pages/Renew'
import Member from './pages/Member'
import Workout from './pages/Workout'
import Profile from './pages/Profile'
import CheckIn from './pages/CheckIn'
import Admin from './pages/Admin'
import Gate from './pages/Gate'
import AdminAttendance from './pages/AdminAttendance'
import AdminMember from './pages/AdminMember'
import AdminWorkouts from './pages/AdminWorkouts'
import AdminRoutines from './pages/AdminRoutines'
import AdminRenewals from './pages/AdminRenewals'
import AdminContent from './pages/AdminContent'
import AdminTools from './pages/AdminTools'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Legal from './pages/Legal'
import MyData from './pages/MyData'
import Staff from './pages/Staff'
import { About, Services, PlansPage, PersonalTraining, Gallery, Testimonials, FaqPage, Contact } from './pages/PublicPages'

const MENU: [string, string][] = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/services', 'Services'],
  ['/plans', 'Membership plans'],
  ['/personal-training', 'Personal training'],
  ['/gallery', 'Gallery'],
  ['/testimonials', 'Member stories'],
  ['/faq', 'FAQs'],
  ['/contact', 'Contact'],
  ['/privacy', 'Privacy policy'],
  ['/terms', 'Terms and conditions']
]

function Header() {
  const { session, profile } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur">
      <div className="flex items-center justify-between px-4 py-3">
        <Link to="/" onClick={() => setOpen(false)} className="font-extrabold tracking-tight">
          FC <span className="text-lime-400">WILSON GARDEN</span>
        </Link>
        <div className="flex items-center gap-2">
          {(profile?.role === 'admin' || profile?.role === 'staff') && (
            <Link to={profile.role === 'admin' ? '/admin' : '/staff'} className="rounded-full border border-neutral-700 px-3 py-1.5 text-sm font-bold">
              {profile.role === 'admin' ? 'Admin' : 'Staff'}
            </Link>
          )}
          <Link to={session ? '/account' : '/login'} className="rounded-full bg-lime-400 px-4 py-1.5 text-sm font-bold text-black">
            {session ? 'My Account' : 'Login'}
          </Link>
          <button
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="rounded-full border border-neutral-700 px-3 py-1.5 text-sm font-bold"
          >
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-neutral-800 bg-neutral-950 px-4 py-2">
          {MENU.map(([to, label]) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} className="block py-2.5 text-neutral-200">
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}

// After a password-reset email link, take the member to the "set new password" page
function RecoveryRedirect() {
  const { session, loading } = useAuth()
  const nav = useNavigate()
  useEffect(() => {
    if (loading || !session) return
    let flag = false
    try {
      flag = sessionStorage.getItem('fc-recovery') === '1'
      if (flag) sessionStorage.removeItem('fc-recovery')
    } catch {
      /* ignore */
    }
    if (flag) nav('/reset-password', { replace: true })
  }, [loading, session])
  return null
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <SplashGate />
        <Header />
        <InstallPrompt />
        <RecoveryRedirect />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/personal-training" element={<PersonalTraining />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/testimonials" element={<Testimonials />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Legal slug="privacy" />} />
          <Route path="/terms" element={<Legal slug="terms" />} />
          <Route path="/my-data" element={<MyData />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/account" element={<Account />} />
          <Route path="/pay" element={<Pay />} />
          <Route path="/renew" element={<Renew />} />
          <Route path="/member" element={<Member />} />
          <Route path="/workout/:slug" element={<Workout />} />
          <Route path="/routine/:id" element={<Workout />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/checkin" element={<CheckIn />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/gate" element={<Gate />} />
          <Route path="/admin/attendance" element={<AdminAttendance />} />
          <Route path="/admin/member/:id" element={<AdminMember />} />
          <Route path="/admin/workouts" element={<AdminWorkouts />} />
          <Route path="/admin/routines" element={<AdminRoutines />} />
          <Route path="/admin/renewals" element={<AdminRenewals />} />
          <Route path="/admin/content" element={<AdminContent />} />
          <Route path="/admin/tools" element={<AdminTools />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}
