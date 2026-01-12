import { AnimatePresence } from 'framer-motion'
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { BirdsProvider } from './state/BirdsContext.jsx'
import { ThemeProvider } from './state/ThemeContext.jsx'
import Layout from './ui/Layout/Layout.jsx'
import AboutPage from './ui/pages/AboutPage.jsx'
import BirdsPage from './ui/pages/BirdsPage.jsx'
import CareGuidePage from './ui/pages/CareGuidePage.jsx'
import ContactPage from './ui/pages/ContactPage.jsx'
import HomePage from './ui/pages/HomePage.jsx'

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="/birds" element={<BirdsPage />} />
          <Route path="/care-guide" element={<CareGuidePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Route>

        <Route path="/admin/*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  )
}

export default function App() {
  const initialEntry =
    typeof window === 'undefined' ? '/' : `${window.location.pathname}${window.location.search}${window.location.hash}`

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.pathname === '/' && !window.location.search && !window.location.hash) return
    window.history.replaceState({}, '', '/')
  }, [])

  return (
    <ThemeProvider>
      <BirdsProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AnimatedRoutes />
        </MemoryRouter>
      </BirdsProvider>
    </ThemeProvider>
  )
}
