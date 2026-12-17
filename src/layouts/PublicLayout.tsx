import { motion } from 'framer-motion';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { OnboardingWalkthrough } from '../components/common/OnboardingWalkthrough';
import { PwaStatusBar } from '../components/common/PwaStatusBar';
import { PublicFooter } from '../components/navigation/PublicFooter';
import { PublicNavbar } from '../components/navigation/PublicNavbar';

export function PublicLayout() {
  const { pathname } = useLocation();
  const [tourSignal, setTourSignal] = useState(0);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <PublicNavbar onOpenGuide={() => setTourSignal((n) => n + 1)} />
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
      <OnboardingWalkthrough scope="public" forceOpenSignal={tourSignal} />
    </div>
  );
}
