import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { loadAdminPortalOpen } from '../../lib/storage'
import Footer from './Footer'
import TopNav from './TopNav'
import WhatsAppFloat from '../components/WhatsAppFloat'

export default function Layout() {
  const location = useLocation()
  const adminPortal = loadAdminPortalOpen()

  return (
    <div className="h-[100svh] overflow-hidden bg-gradient-to-b from-sky-50 via-feather-100 to-white dark:from-slate-950 dark:via-slate-950 dark:to-slate-950">
      {!adminPortal && <TopNav />}
      <div
        className={`${adminPortal ? 'h-[100svh]' : 'mt-[80px] h-[calc(100svh-80px)]'} app-scroll overflow-y-auto`}
      >
        <div className="min-h-full flex flex-col">
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
            className="flex-1"
          >
            <Outlet />
          </motion.main>

          {!adminPortal && <Footer />}
        </div>
      </div>
      {!adminPortal && <WhatsAppFloat />}
    </div>
  )
}
