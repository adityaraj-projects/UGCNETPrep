import { motion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import { PublicFooter } from '../components/navigation/PublicFooter';
import { PublicNavbar } from '../components/navigation/PublicNavbar';
import { PwaStatusBar } from '../components/common/PwaStatusBar';

export function PublicLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <PublicNavbar />
      <div className="mx-auto w-full max-w-7xl px-4 pt-2 sm:px-6 lg:px-8">
        <PwaStatusBar />
      </div>
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="flex-1"
      >
        <Outlet />
      </motion.main>
      <PublicFooter />
    </div>
  );
}
