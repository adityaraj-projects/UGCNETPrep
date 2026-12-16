import { motion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import { PublicFooter } from '../components/navigation/PublicFooter';
import { PublicNavbar } from '../components/navigation/PublicNavbar';

export function PublicLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <PublicNavbar />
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
