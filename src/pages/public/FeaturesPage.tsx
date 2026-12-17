import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  Library,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { SectionReveal } from '../../components/common/SectionReveal';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { cn } from '../../lib/utils';

type FeatureDomain = 'all' | 'learning' | 'assessment' | 'planning' | 'admin';

const FEATURE_CATALOG: {
  id: string;
  title: string;
  domain: Exclude<FeatureDomain, 'all'>;
  phase: string;
  icon: typeof Layers;
  summary: string;
  highlights: string[];
  featured?: boolean;
}[] = [
  {
    id: 'f-syllabus',
    title: '6-Level Hierarchical Syllabus Engine',
    domain: 'learning',
    phase: 'Phase 1–3',
    icon: Layers,
    featured: true,
    summary: 'Examination → Subject → Paper → Unit → Topic → Subtopic with configurable Paper 2.',
    highlights: [
      'Not Started / In Progress / Completed / Needs Revision / Mastered',
      'Transparent weighted progress formulas per paper',
    ],
  },
  {
    id: 'f-resources',
    title: 'Study Materials & Embedded YouTube Center',
    domain: 'learning',
    phase: 'Phase 4',
    icon: Library,
    summary: 'Private-bucket signed-URL PDFs, study notes, and official YouTube video progress tracking.',
    highlights: [
      'Reading progress & material bookmarks',
      'Zero unauthorized video redistribution',
    ],
  },
  {
    id: 'f-pyq',
    title: 'PYQ Archive & 7-Type MCQ Engine',
    domain: 'assessment',
    phase: 'Phase 4–5',
    icon: BookOpen,
    summary: 'Year-tagged PYQs plus Assertion-Reason, Match the Following, Statements, Sequence & Numerical.',
    highlights: [
      'Offline-safe autosave queue before submission',
      'Server-side grading & weak-topic attribution',
    ],
  },
  {
    id: 'f-mock',
    title: 'Configurable NTA-Style Mock Exam Simulator',
    domain: 'assessment',
    phase: 'Phase 6',
    icon: ClipboardCheck,
    featured: true,
    summary: 'Paper 1, Paper 2, and Full-Length mock tests with dynamic scoring and server-authoritative timers.',
    highlights: [
      '5-state question palette & sequential/free section switching',
      'Attempt immutability & historical scorecards',
    ],
  },
  {
    id: 'f-planner',
    title: 'Personalized Study Planner & Spaced Revision',
    domain: 'planning',
    phase: 'Phase 6',
    icon: CalendarCheck,
    summary: 'Daily/weekly targets, study cadence tracking, and post-revision improvement telemetry.',
    highlights: [
      'Separates syllabus completion from exam readiness',
      'Weak-topic prioritization across modules',
    ],
  },
  {
    id: 'f-admin',
    title: 'Admin Governance & Official Policy Verification',
    domain: 'admin',
    phase: 'Phase 1–6',
    icon: ShieldCheck,
    summary: 'Full Draft → Review → Publish → Archive lifecycle and NTA bulletin verification guardrails.',
    highlights: [
      'RBAC + PostgreSQL RLS isolation',
      'Dual-hat Admin to Student workspace switcher',
    ],
  },
];

const FILTERS: { id: FeatureDomain; label: string }[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'learning', label: 'Syllabus & Learning' },
  { id: 'assessment', label: 'PYQs & Mocks' },
  { id: 'planning', label: 'Planner & Revision' },
  { id: 'admin', label: 'Admin & Policy' },
];

export function FeaturesPage() {
  const [selectedDomain, setSelectedDomain] = useState<FeatureDomain>('all');

  const visibleFeatures =
    selectedDomain === 'all'
      ? FEATURE_CATALOG
      : FEATURE_CATALOG.filter((item) => item.domain === selectedDomain);

  return (
    <div className="bg-hero-grid min-h-full">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Platform Capabilities"
          title="Every module engineered for measurable UGC NET & JRF progress"
          description="Filter the NETPrep capability architecture across syllabus tracking, assessment engines, study planning, and administrative governance."
          actions={
            <Button asChild className="min-h-[42px]">
              <Link to="/register">
                Start Free Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />

        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div
            className="inline-flex gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-2xs dark:border-slate-800 dark:bg-[#0D1320]"
            role="tablist"
            aria-label="Filter features by domain"
          >
            {FILTERS.map((filter) => {
              const isSelected = selectedDomain === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDomain(filter.id)}
                  className={cn(
                    'relative min-h-[42px] cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors',
                    isSelected
                      ? 'text-white'
                      : 'text-slate-600 hover:bg-indigo-50/85 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-slate-100',
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="features-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-0 rounded-xl bg-indigo-600 shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{filter.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <SectionReveal>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleFeatures.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.id}
                  className={cn(
                    'group flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-700/80',
                    feature.featured &&
                      selectedDomain === 'all' &&
                      'border-indigo-200/90 bg-gradient-to-br from-white to-indigo-50/40 dark:border-indigo-900/70 dark:from-[#111827] dark:to-indigo-950/25',
                  )}
                >
                  <CardHeader>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-400 dark:ring-indigo-900/60">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="indigo">{feature.phase}</Badge>
                        <span className="text-xs font-medium capitalize text-slate-400">
                          {feature.domain}
                        </span>
                      </div>
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                    <CardDescription>{feature.summary}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                      {feature.highlights.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </SectionReveal>
      </div>
    </div>
  );
}
