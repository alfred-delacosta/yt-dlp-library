import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { api, useAuthStore } from './lib/axios'
import { initializeApp } from './lib/initialize'
import AppShell from './components/layout/AppShell'
import MediaSkeleton from './components/library/MediaSkeleton'
import Login from './pages/Login'
import Signup from './pages/Signup'

const Home = lazy(() => import('./pages/Home'))
const Library = lazy(() => import('./pages/Library'))
const Download = lazy(() => import('./pages/Download'))
const Tags = lazy(() => import('./pages/Tags'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Account = lazy(() => import('./pages/Account'))
const ViewMedia = lazy(() => import('./pages/ViewMedia'))
const EditVideo = lazy(() => import('./pages/EditVideo'))
const Legacy = lazy(() => import('./pages/Legacy'))
const Duplicates = lazy(() => import('./pages/Duplicates'))
const History = lazy(() => import('./pages/History'))
const WatchLater = lazy(() => import('./pages/WatchLater'))
const Playlists = lazy(() => import('./pages/Playlists'))
const PlaylistDetail = lazy(() => import('./pages/PlaylistDetail'))

function ProtectedRoute({ children }) {
  const { isAuthenticated, accessToken } = useAuthStore()
  if (!isAuthenticated && !accessToken) {
    return <Navigate to="/login" replace />
  }
  return children
}

function RedirectAuthenticatedUser({ children }) {
  const { isAuthenticated, accessToken } = useAuthStore()
  if (isAuthenticated || accessToken) {
    return <Navigate to="/" replace />
  }
  return children
}

function App() {
  const { accessToken, refreshSession } = useAuthStore()
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    (async () => {
      try {
        await refreshSession()
      } catch {
        /* not signed in */
      }
      await initializeApp()
      setBooting(false)
    })()
  }, [refreshSession])

  useEffect(() => {
    if (accessToken) {
      api.defaults.headers.common.Authorization = `Bearer ${accessToken}`
    } else {
      delete api.defaults.headers.common.Authorization
    }
  }, [accessToken])

  if (booting) {
    return (
      <div
        className="page-enter"
        style={{
          padding: 'calc(1.5rem + var(--safe-top)) calc(1.5rem + var(--safe-right)) calc(1.5rem + var(--safe-bottom)) calc(1.5rem + var(--safe-left))',
        }}
      >
        <MediaSkeleton />
      </div>
    )
  }

  return (
    <Suspense fallback={<MediaSkeleton />}>
      <Routes>
        <Route
          path="/login"
          element={(
            <RedirectAuthenticatedUser>
              <Login />
            </RedirectAuthenticatedUser>
          )}
        />
        <Route
          path="/signup"
          element={(
            <RedirectAuthenticatedUser>
              <Signup />
            </RedirectAuthenticatedUser>
          )}
        />
        <Route
          element={(
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          )}
        >
          <Route path="/" element={<Home />} />
          <Route path="/videos" element={<Library />} />
          <Route path="/audio" element={<Library />} />
          <Route path="/history" element={<History />} />
          <Route path="/watch-later" element={<WatchLater />} />
          <Route path="/playlists" element={<Playlists />} />
          <Route path="/playlists/:id" element={<PlaylistDetail />} />
          <Route path="/download" element={<Download />} />
          <Route path="/tags" element={<Tags />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/account" element={<Account />} />
          <Route path="/duplicates" element={<Duplicates />} />
          <Route path="/video/:id" element={<ViewMedia type="video" />} />
          <Route path="/mp3/:id" element={<ViewMedia type="mp3" />} />
          <Route path="/edit/video/:id" element={<EditVideo />} />
          <Route path="/legacy" element={<Legacy />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default App
