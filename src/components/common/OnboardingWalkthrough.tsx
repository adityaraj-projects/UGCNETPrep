import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

export type WalkthroughScope = 'public' | 'student' | 'admin';

interface TourStep {
  title: string;
  locationLabel: string;
  description: string;
  howToUse: string;
  route: string;
  routeLabel: string;
}

const TOUR_STEPS: Record<WalkthroughScope, TourStep[]> = {
  public: [
    {
      title: 'Welcome to NETPrep Command Center',
      locationLabel: 'Home · Overview',
      description:
        'Everything for UGC NET & JRF 2027 lives here — syllabus tracking, PYQs, 7-format practice, NTA mocks, and verified official notices.',
      howToUse:
        'Tap any question inside "Questions NETPrep Answers Daily" on the hero card to preview which module handles it.',
      route: '/',
      routeLabel: 'Stay on Home',
    },
    {
      title: 'Explore Full Capabilities & Preparation Menu',
      locationLabel: 'Navbar · Features & Preparation',
      description:
        'Use the top Preparation menu (or mobile menu drawer) to jump straight to Syllabus, PYQs, MCQ Practice, or Mock Simulator.',
      howToUse:
        'Filter capabilities by domain on the Features page to inspect Learning, Practice, Planner, and Admin tools.',
      route: '/features',
      routeLabel: 'Open Features',
    },
    {
      title: 'Verify 2027 NTA Exam Rules & Notices',
      locationLabel: 'Navbar · Exam Info',
      description:
        'Exam Info separates Overview, Notifications timeline, Eligibility, Exam Pattern, Important Dates, and Official Sources cleanly.',
      howToUse:
        'Look for verification badges: pending 2027 updates are always flagged clearly rather than guessed.',
      route: '/exam-info',
      routeLabel: 'Open Exam Info',
    },
    {
      title: 'Enter Your Workspace Instantly',
      locationLabel: 'Sign In · Demo or Account',
      description:
        'Sign in with your Supabase account or launch the instant Student Demo / Admin Demo from the Login screen or Hero CTA.',
      howToUse:
        'Click "Explore Student Workspace" anytime to preview daily targets, syllabus tree, and mock tools.',
      route: '/login',
      routeLabel: 'Go to Sign In',
    },
  ],
  student: [
    {
      title: '1. Daily Command & Preparation Rings',
      locationLabel: 'Sidebar · Dashboard',
      description:
        'Your Dashboard tracks Syllabus Completion separately from Mock Exam Readiness so you always know study progress vs exam score.',
      howToUse:
        'Use "+ Add Daily Target" to schedule study blocks and inspect Weak Topics requiring immediate focus.',
      route: '/student',
      routeLabel: 'View Dashboard',
    },
    {
      title: '2. Syllabus & Configurable Paper 2',
      locationLabel: 'Sidebar / Bottom Bar · Syllabus',
      description:
        'Track Paper 1 (Teaching & Research Aptitude) and your chosen Paper 2 subject down to Unit, Topic, and Subtopic level.',
      howToUse:
        'Select your Paper 2 subject, filter by status, mark topics Completed or Needs Revision, and save personal notes.',
      route: '/student/syllabus',
      routeLabel: 'Open Syllabus Tracker',
    },
    {
      title: '3. Study Materials & YouTube Lectures',
      locationLabel: 'Sidebar · Materials & Videos',
      description:
        'Browse syllabus-mapped PDF notes and official YouTube lectures inside one clean library with bookmarking.',
      howToUse:
        'Filter by Paper or Unit and continue reading right where you left off.',
      route: '/student/resources',
      routeLabel: 'Open Materials Hub',
    },
    {
      title: '4. PYQ Archive & 7-Format MCQ Practice',
      locationLabel: 'Sidebar · PYQ Archive & MCQ Engine',
      description:
        'Drill year-tagged Official PYQs or launch Topic, Unit, Weak-Topic, and Mixed practice sessions across all 7 NET formats.',
      howToUse:
        'Responses autosave continuously; review full explanations and accuracy metrics right after submission.',
      route: '/student/mcq',
      routeLabel: 'Open MCQ Engine',
    },
    {
      title: '5. NTA-Style Mock Examinations',
      locationLabel: 'Sidebar / Bottom Bar · Mock',
      description:
        'Attempt timed Paper 1, Paper 2, or full mocks with the 5-state Question Palette, Mark-for-Review, and Pre-Submit summary.',
      howToUse:
        'On mobile phones, tap the "Palette" button beside Question numbers to jump cleanly across sections.',
      route: '/student/mocks',
      routeLabel: 'Open Mock Center',
    },
    {
      title: '6. Analytics, Revision & Official Updates',
      locationLabel: 'Sidebar · Analytics & Revision',
      description:
        'Review mock vs practice accuracy separately, inspect weak topics, and check official 2027 NTA eligibility & bulletins.',
      howToUse:
        'You can replay this walkthrough anytime using the "Guide" button in the top bar.',
      route: '/student/analytics',
      routeLabel: 'Open Analytics',
    },
  ],
  admin: [
    {
      title: '1. Operations & Audit Overview',
      locationLabel: 'Sidebar · Overview',
      description:
        'Monitor published exam cycles, Paper 1 & Paper 2 unit coverage, content pipelines, and recent admin activity.',
      howToUse:
        'Use any summary card to jump straight to that management console.',
      route: '/admin',
      routeLabel: 'Stay on Overview',
    },
    {
      title: '2. Official 2027 Exam & Notification Control',
      locationLabel: 'Sidebar · Exam Info & Bulletins',
      description:
        'Manage NTA Cycles, Exam Information, Eligibility Criteria, Exam Patterns, Notices, and Source URLs with verification status.',
      howToUse:
        'Keep unannounced 2027 entries marked Pending Official Notification until verified from ugcnet.nta.ac.in.',
      route: '/admin/exam-info',
      routeLabel: 'Open Exam Governance',
    },
    {
      title: '3. Hierarchical Syllabus & Content Library',
      locationLabel: 'Sidebar · Syllabus & Materials',
      description:
        'Create and publish Subjects, Papers, Units, Topics, Subtopics, private-bucket PDFs, and YouTube lectures.',
      howToUse:
        'Use the top tabs in each console to move cleanly between hierarchy levels or import JSON.',
      route: '/admin/syllabus',
      routeLabel: 'Open Syllabus Manager',
    },
    {
      title: '4. Question Bank, PYQs & Mock Builder',
      locationLabel: 'Sidebar · Assessment Bank',
      description:
        'Author 7-format questions, run validated CSV/JSON bulk imports, and build timed or scheduled NTA mocks.',
      howToUse:
        'Mocks enforce attempt immutability once published and attempted — clone a mock to publish revisions.',
      route: '/admin/mocks',
      routeLabel: 'Open Mock Builder',
    },
    {
      title: '5. One-Click Student Workspace Switch',
      locationLabel: 'Top Bar · Switch to Student Prep',
      description:
        'Admins can test and prepare in the Student Preparation Cockpit anytime with one click in the Top Bar.',
      howToUse:
        'Click "Guide" in the Top Bar whenever you want to revisit this quick tour.',
      route: '/student',
      routeLabel: 'Switch to Student View',
    },
  ],
};

function getStorageKey(scope: WalkthroughScope) {
  return `netprep-walkthrough-seen-${scope}-v1`;
}

interface OnboardingWalkthroughProps {
  scope: WalkthroughScope;
  forceOpenSignal?: number;
}

export function OnboardingWalkthrough({
  scope,
  forceOpenSignal = 0,
}: OnboardingWalkthroughProps) {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(getStorageKey(scope)) === '1';
    } catch {
      return false;
    }
  });
  const [manualSignalHandled, setManualSignalHandled] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  const isManuallyOpened = forceOpenSignal > manualSignalHandled;
  const isOpen = isManuallyOpened || !dismissed;

  const steps = TOUR_STEPS[scope];
  const current = steps[Math.min(stepIdx, steps.length - 1)];

  const handleCloseAndRemember = () => {
    try {
      window.localStorage.setItem(getStorageKey(scope), '1');
    } catch {
      // ignore storage quota errors
    }
    setDismissed(true);
    setManualSignalHandled(forceOpenSignal);
    setStepIdx(0);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleCloseAndRemember();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          aria-label="NETPrep quick walkthrough guide"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={cn(
            'fixed right-4 z-40 w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-indigo-200/90 bg-white/95 p-4 shadow-2xl shadow-indigo-950/15 backdrop-blur-md sm:p-5 dark:border-indigo-800/80 dark:bg-[#0D1320]/95 dark:shadow-black/50',
            scope === 'public'
              ? 'bottom-4'
              : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6',
          )}
        >
          {/* Progress Rail */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-1.5">
                <Badge variant="indigo" className="text-[10px]">
                  Quick Walkthrough
                </Badge>
                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {stepIdx + 1} / {steps.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCloseAndRemember}
                className="h-8 min-h-[34px] px-2.5 text-xs text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Skip Tour
              </Button>
              <button
                type="button"
                onClick={handleCloseAndRemember}
                aria-label="Close walkthrough guide"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-3.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500"
              animate={{ width: `${((stepIdx + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>

          {/* Step Content */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Sparkles className="h-3 w-3 text-indigo-500" aria-hidden="true" />
              <span>{current.locationLabel}</span>
            </div>

            <h3 className="text-base font-bold leading-snug text-slate-900 dark:text-white">
              {current.title}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {current.description}
            </p>
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              <span className="font-semibold">How to use: </span>
              {current.howToUse}
            </div>
          </div>

          {/* Footer Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to={current.route}
              onClick={() => {
                if (stepIdx === steps.length - 1) {
                  handleCloseAndRemember();
                }
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {current.routeLabel}
            </Link>

            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </Button>
              )}
              {stepIdx < steps.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                >
                  Next
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={handleCloseAndRemember}>
                  Finish Tour
                </Button>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
