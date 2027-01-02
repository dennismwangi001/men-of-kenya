import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './auth'
import { Spinner } from './ui'
import Layout from './components/Layout'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Feed from './pages/Feed'
import PostDetail from './pages/PostDetail'
import Circles from './pages/Circles'
import CircleDetail from './pages/CircleDetail'
import Chat from './pages/Chat'
import Football from './pages/Football'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import Brothers from './pages/Brothers'
import Opportunities from './pages/Opportunities'
import Support from './pages/Support'
import Profile from './pages/Profile'
import Guidelines from './pages/Guidelines'
import { Privacy, Terms } from './pages/Legal'
import Admin from './pages/Admin'

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="full-center"><Spinner label="Checking your account…" /></div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

function StaffOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="full-center"><Spinner /></div>
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin' && user.role !== 'moderator') return <Navigate to="/feed" replace />
  return children
}

export default function App() {
  const { user, loading } = useAuth()

  return (
    <Routes>
      <Route path="/" element={loading ? <div className="full-center"><Spinner /></div> : (user ? <Navigate to="/feed" replace /> : <Landing />)} />
      <Route path="/login" element={user ? <Navigate to="/feed" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/feed" replace /> : <Register />} />
      <Route path="/forgot-password" element={user ? <Navigate to="/feed" replace /> : <ForgotPassword />} />
      <Route path="/reset-password" element={user ? <Navigate to="/feed" replace /> : <ResetPassword />} />
      <Route path="/guidelines" element={<Guidelines />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/feed" element={<Feed />} />
        <Route path="/post/:id" element={<PostDetail />} />
        <Route path="/circles" element={<Circles />} />
        <Route path="/circles/:id" element={<CircleDetail />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/football" element={<Football />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/brothers" element={<Brothers />} />
        <Route path="/opportunities" element={<Opportunities />} />
        <Route path="/support" element={<Support />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/admin" element={<StaffOnly><Admin /></StaffOnly>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
