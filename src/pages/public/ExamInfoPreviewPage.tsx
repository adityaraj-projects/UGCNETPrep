import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Globe,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { cn } from '../../lib/utils';
import { fetchPublicExaminationPortalData } from '../../services/examService';
import type { VerificationStatus } from '../../types/domain';

type PortalTab =
  | 'overview'
  | 'notifications'
  | 'eligibility'
  | 'patterns'
  | 'dates'
  | 'sources';

const PORTAL_TABS: { id: PortalTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'patterns', label: 'Exam Pattern' },
  { id: 'dates', label: 'Important Dates' },
  { id: 'sources', label: 'Official Sources' },
];

const EMPTY_CYCLES: NonNullable<Awaited<ReturnType<typeof fetchPublicExaminationPortalData>>['cycles']> = [];
const EMPTY_INFO: NonNullable<Awaited<ReturnType<typeof fetchPublicExaminationPortalData>>['information']> = [];
const EMPTY_ELIGIBILITY: NonNullable<Awaited<ReturnType<typeof fetchPublicExaminationPortalData>>['eligibility']> = [];
const EMPTY_PATTERNS: NonNullable<Awaited<ReturnType<typeof fetchPublicExaminationPortalData>>['patterns']> = [];
const EMPTY_NOTIFICATIONS: NonNullable<Awaited<ReturnType<typeof fetchPublicExaminationPortalData>>['notifications']> = [];

export function ExamInfoPreviewPage() {
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-exam-portal'],
    queryFn: fetchPublicExaminationPortalData,
  });

  const cycles = data?.cycles ?? EMPTY_CYCLES;
  const information = data?.information ?? EMPTY_INFO;
  const eligibility = data?.eligibility ?? EMPTY_ELIGIBILITY;
  const patterns = data?.patterns ?? EMPTY_PATTERNS;
  const notifications = data?.notifications ?? EMPTY_NOTIFICATIONS;

  const latestVerifiedDate = useMemo(() => {
    const dates = [
      ...information.map((r) => r.lastVerifiedDate),
      ...eligibility.map((r) => r.last_verified_date),
      ...patterns.map((r) => r.last_verified_date),
      ...notifications.map((r) => r.last_verified_date),
    ].filter((d): d is string => Boolean(d));
    if (dates.length === 0) return null;
    return dates.sort().reverse()[0];
  }, [information, eligibility, patterns, notifications]);

  const officialSourceDirectory = useMemo(() => {
    const byUrl = new Map<
      string,
      {
        title: string;
        organization: string;
        url: string;
        lastChecked: string | null;
        status: VerificationStatus;
      }
    >();

    for (const rec of information) {
      if (rec.sourceUrl) {
        byUrl.set(rec.sourceUrl, {
          title: rec.sourceTitle,
          organization: rec.sourceTitle,
          url: rec.sourceUrl,
          lastChecked: rec.lastVerifiedDate ?? null,
          status: rec.verificationStatus,
        });
      }
    }
    for (const el of eligibility) {
      if (el.official_source_url && !byUrl.has(el.official_source_url)) {
        byUrl.set(el.official_source_url, {
          title: 'UGC NET Eligibility Notice',
          organization: el.source_organization,
          url: el.official_source_url,
          lastChecked: el.last_verified_date ?? null,
          status: el.verification_status as VerificationStatus,
        });
      }
    }
    for (const n of notifications) {
      if (n.official_url && !byUrl.has(n.official_url)) {
        byUrl.set(n.official_url, {
          title: n.title,
          organization: 'National Testing Agency (NTA)',
          url: n.official_url,
          lastChecked: n.last_verified_date ?? null,
          status: n.verification_status as VerificationStatus,
        });
      }
    }
    if (!byUrl.has('https://ugcnet.nta.ac.in/')) {
      byUrl.set('https://ugcnet.nta.ac.in/', {
        title: 'NTA UGC NET Official Examination Portal',
        organization: 'National Testing Agency (NTA)',
        url: 'https://ugcnet.nta.ac.in/',
        lastChecked: latestVerifiedDate,
        status: 'verified_official',
      });
    }
    return Array.from(byUrl.values());
  }, [information, eligibility, notifications, latestVerifiedDate]);

  const primaryCycle = cycles[0];
  const anyConfirmedDates = cycles.some((c) => c.is_dates_confirmed && Boolean(c.exam_start_date));

  return (
    <div className="bg-hero-grid min-h-full">
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {/* Premium Official Portal Header Card */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-md backdrop-blur-xs sm:p-8 dark:border-slate-800 dark:bg-[#0D1320]/95">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="indigo">Official Examination Intelligence</Badge>
                <Badge variant="emerald" className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Official Source Guarded
                </Badge>
                {latestVerifiedDate && (
                  <Badge variant="neutral" className="font-mono text-[11px]">
                    Last Checked: {latestVerifiedDate}
                  </Badge>
                )}
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                UGC NET &amp; JRF 2027 — Official Examination Intelligence Center
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                Your structured reference for examination notifications, eligibility criteria,
                examination patterns, official updates, and verified information.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
              <Button asChild size="lg" className="min-h-[44px] shadow-sm">
                <a href="https://ugcnet.nta.ac.in/" target="_blank" rel="noreferrer">
                  Official NTA Portal
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" size="default" className="min-h-[42px]">
                <Link to="/login">Admin Verification Sign In</Link>
              </Button>
            </div>
          </div>

          {/* 2027 Verification Policy Guardrail Banner */}
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/80 p-4 text-sm text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <p className="font-semibold">Zero-Fabrication Verification Policy</p>
              <p className="text-xs leading-relaxed opacity-90">
                Pending 2027 NTA notifications, eligibility amendments, exam dates, and cut-offs are
                never guessed or presented as confirmed. Always inspect the verification badge and
                official source link on each entry.
              </p>
            </div>
          </div>
        </section>

        {data?.sourceMode === 'demo_fallback' && (
          <DemoDataNotice label="Showing static Phase 1 reference framework because Supabase environment variables are not configured. When connected to Supabase, this portal renders live published cycles, eligibility, patterns, and NTA notifications." />
        )}

        {/* Horizontally Scrollable Animated Tabs */}
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div
            role="tablist"
            aria-label="Examination portal sections"
            className="inline-flex min-w-full gap-1.5 rounded-2xl border border-slate-200/90 bg-white/90 p-1.5 shadow-2xs sm:min-w-0 dark:border-slate-800 dark:bg-[#0D1320]"
          >
            {PORTAL_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'relative min-h-[42px] cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors',
                    isSelected
                      ? 'text-white dark:text-white'
                      : 'text-slate-600 hover:bg-indigo-50/85 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-slate-100',
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="exam-portal-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-0 rounded-xl bg-indigo-600 shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Portal Body */}
        {isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            Failed to load examination portal data:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </div>
        ) : isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {/* TAB 1: OVERVIEW DASHBOARD */}
            {activeTab === 'overview' && (
              <section className="space-y-6">
                {/* 5 Status Overview Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <Card className="overflow-hidden">
                    <div aria-hidden="true" className="h-1 w-full bg-indigo-600" />
                    <CardHeader className="pb-2">
                      <CardDescription className="text-xs font-medium">Exam Cycle</CardDescription>
                      <CardTitle className="text-base">
                        {primaryCycle?.name ?? 'UGC NET / JRF 2027'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-500 dark:text-slate-400">
                      {primaryCycle?.code ?? 'Targeted 2027 Cycle'}
                    </CardContent>
                  </Card>

                  <Card className="overflow-hidden">
                    <div aria-hidden="true" className="h-1 w-full bg-amber-500" />
                    <CardHeader className="pb-2">
                      <CardDescription className="text-xs font-medium">
                        Notification Status
                      </CardDescription>
                      <CardTitle className="text-base">
                        {notifications.length > 0
                          ? `${notifications.length} Notice(s)`
                          : 'Awaiting Official Notification'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <VerificationBadge
                        status={
                          notifications.length > 0
                            ? (notifications[0].verification_status as VerificationStatus)
                            : 'pending_official_notification'
                        }
                      />
                    </CardContent>
                  </Card>

                  <Card className="overflow-hidden">
                    <div aria-hidden="true" className="h-1 w-full bg-blue-500" />
                    <CardHeader className="pb-2">
                      <CardDescription className="text-xs font-medium">
                        Eligibility Rules
                      </CardDescription>
                      <CardTitle className="text-base">
                        {eligibility.length > 0
                          ? `${eligibility.length} Criteria Verified`
                          : 'Awaiting Official Notification'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-500 dark:text-slate-400">
                      {eligibility.length > 0
                        ? 'Published from verified records'
                        : 'Pending 2027 Information Bulletin'}
                    </CardContent>
                  </Card>

                  <Card className="overflow-hidden">
                    <div aria-hidden="true" className="h-1 w-full bg-violet-500" />
                    <CardHeader className="pb-2">
                      <CardDescription className="text-xs font-medium">Exam Pattern</CardDescription>
                      <CardTitle className="text-base">
                        {patterns.length > 0
                          ? `${patterns.length} Pattern Specs`
                          : 'Awaiting Official Notification'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-500 dark:text-slate-400">
                      {patterns.length > 0
                        ? 'Paper 1 & Paper 2 structure active'
                        : 'Cycle pattern confirmation pending'}
                    </CardContent>
                  </Card>

                  <Card className="overflow-hidden">
                    <div aria-hidden="true" className="h-1 w-full bg-emerald-500" />
                    <CardHeader className="pb-2">
                      <CardDescription className="text-xs font-medium">
                        Official Sources
                      </CardDescription>
                      <CardTitle className="text-base">
                        {officialSourceDirectory.length} Linked Sources
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-emerald-700 dark:text-emerald-400">
                      NTA Primary Domain Verified
                    </CardContent>
                  </Card>
                </div>

                {/* Published Cycles */}
                {cycles.length > 0 && (
                  <div
                    className={
                      cycles.length === 1
                        ? 'grid grid-cols-1 gap-4'
                        : 'grid gap-4 sm:grid-cols-2'
                    }
                  >
                    {cycles.map((cycle) => (
                      <Card key={cycle.id} className="transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800/80">
                        <CardHeader className="p-5 sm:p-6">
                          <div className="flex items-center justify-between gap-2">
                            <VerificationBadge
                              status={cycle.verification_status as VerificationStatus}
                            />
                            <span className="font-mono text-xs text-slate-500">{cycle.code}</span>
                          </div>
                          <CardTitle className="mt-1.5 text-lg">{cycle.name}</CardTitle>
                          <CardDescription>
                            {cycle.is_dates_confirmed && cycle.exam_start_date
                              ? `Official Exam Window: ${cycle.exam_start_date} – ${cycle.exam_end_date ?? cycle.exam_start_date}`
                              : 'Official 2027 dates pending NTA public notice'}
                          </CardDescription>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                )}

                {/* Published Official Reference Information Records */}
                <div
                  className={
                    information.length === 1
                      ? 'grid grid-cols-1 gap-5'
                      : 'grid gap-5 md:grid-cols-2'
                  }
                >
                  {information.map((record) => (
                    <Card
                      key={record.id}
                      className="flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800/80"
                    >
                      <CardHeader>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <VerificationBadge status={record.verificationStatus} />
                          <Badge variant="neutral">{record.applicableCycle}</Badge>
                        </div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <FileCheck2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span>{record.title}</span>
                        </CardTitle>
                        <CardDescription>{record.summary}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                          {record.details.map((line) => (
                            <li key={line} className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Source: {record.sourceTitle}
                            </span>
                            <a
                              href={record.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              Verify Source
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <p className="mt-1.5">
                            Last checked:{' '}
                            <span className="font-mono">{record.lastVerifiedDate}</span> · Bulletin
                            Date: {record.publicationDate ?? 'Pending 2027 Release'}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 2: VERTICAL NOTIFICATION TIMELINE */}
            {activeTab === 'notifications' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                    <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    Official Notification Timeline
                  </h2>
                </div>

                {notifications.length === 0 ? (
                  <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <CardContent className="flex flex-col items-start gap-2 p-6 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <Badge variant="amber">Awaiting Official Notification</Badge>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          No official 2027 NTA notifications have been published in the database yet.
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Once NTA releases official bulletins, verified notices appear here in
                          chronological timeline order.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-2.5 before:top-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                    {notifications.map((notice) => (
                      <div key={notice.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-white bg-indigo-600 ring-2 ring-indigo-200 dark:border-slate-950 dark:ring-indigo-900"
                        />
                        <Card className="hover:shadow-md">
                          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <VerificationBadge
                                  status={notice.verification_status as VerificationStatus}
                                />
                                <Badge variant="neutral">
                                  {notice.category.replace('_', ' ')}
                                </Badge>
                                <span className="font-mono text-xs text-slate-500">
                                  {notice.publication_date ?? 'Date pending'}
                                </span>
                              </div>
                              <p className="text-base font-bold text-slate-900 dark:text-white">
                                {notice.title}
                              </p>
                              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                {notice.summary}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Last checked:{' '}
                                <span className="font-mono">
                                  {notice.last_verified_date ?? 'Pending'}
                                </span>
                              </p>
                            </div>
                            {notice.official_url && (
                              <Button variant="outline" size="sm" asChild className="shrink-0">
                                <a href={notice.official_url} target="_blank" rel="noreferrer">
                                  Official Source <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: ELIGIBILITY */}
            {activeTab === 'eligibility' && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Official Eligibility Criteria
                </h2>
                {eligibility.length === 0 ? (
                  <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <CardContent className="space-y-2 p-6">
                      <Badge variant="amber">Awaiting Official Notification</Badge>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        Eligibility rules for the 2027 cycle await official NTA Information Bulletin
                        verification.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {eligibility.map((item) => (
                      <Card key={item.id} className="hover:shadow-md">
                        <CardHeader>
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <VerificationBadge
                              status={item.verification_status as VerificationStatus}
                            />
                            <Badge variant="blue">{item.criterion_type.replace('_', ' ')}</Badge>
                          </div>
                          <CardTitle className="text-base">{item.title}</CardTitle>
                          <CardDescription>{item.description}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                          {item.applicable_conditions && (
                            <p className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/70">
                              <span className="font-semibold">Conditions:</span>{' '}
                              {item.applicable_conditions}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-slate-500">
                            <span>
                              Verified:{' '}
                              <span className="font-mono">{item.last_verified_date}</span> ·{' '}
                              {item.source_organization}
                            </span>
                            {item.official_source_url && (
                              <a
                                href={item.official_source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                              >
                                Source <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: EXAM PATTERN */}
            {activeTab === 'patterns' && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <BookOpenCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Official Examination Pattern
                </h2>
                {patterns.length === 0 ? (
                  <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <CardContent className="space-y-2 p-6">
                      <Badge variant="amber">Awaiting Official Notification</Badge>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        Cycle-specific 2027 examination pattern details await official NTA bulletin
                        confirmation.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {patterns.map((pattern) => (
                      <Card
                        key={pattern.id}
                        className="overflow-hidden hover:shadow-md"
                      >
                        <div aria-hidden="true" className="h-1 w-full bg-indigo-600" />
                        <CardHeader>
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <VerificationBadge
                              status={pattern.verification_status as VerificationStatus}
                            />
                            <Badge variant="indigo">
                              {pattern.paper_number === 0
                                ? 'Combined'
                                : `Paper ${pattern.paper_number}`}
                            </Badge>
                          </div>
                          <CardTitle className="text-lg">{pattern.title}</CardTitle>
                          <CardDescription>{pattern.marking_scheme_summary}</CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                            <p className="text-slate-500">Mode</p>
                            <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                              {pattern.exam_mode}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                            <p className="text-slate-500">Duration</p>
                            <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                              {pattern.duration_minutes ? `${pattern.duration_minutes} mins` : 'Pending'}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                            <p className="text-slate-500">Questions</p>
                            <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                              {pattern.question_count ?? 'Pending'}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                            <p className="text-slate-500">Max Marks</p>
                            <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                              {pattern.max_marks ?? 'Pending'}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 5: IMPORTANT DATES */}
            {activeTab === 'dates' && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <CalendarClock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Official Important Dates &amp; Cycle Windows
                </h2>

                {!anyConfirmedDates && (
                  <Card className="border-amber-200/80 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <CardContent className="space-y-2 p-6">
                      <Badge variant="amber">Awaiting Official Notification</Badge>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Official 2027 examination schedule dates have not been announced by NTA yet.
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        NETPrep never estimates or displays unverified examination dates. Confirmed
                        application, admit card, and examination window dates will populate here once
                        verified against official NTA bulletins.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {cycles.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {cycles.map((cycle) => (
                      <Card key={cycle.id}>
                        <CardHeader>
                          <div className="flex items-center justify-between gap-2">
                            <VerificationBadge
                              status={cycle.verification_status as VerificationStatus}
                            />
                            <Badge variant="neutral" className="font-mono">
                              {cycle.exam_year}
                            </Badge>
                          </div>
                          <CardTitle className="mt-1 text-base">{cycle.name}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <p>
                            Window:{' '}
                            <span className="font-mono font-semibold">
                              {cycle.is_dates_confirmed && cycle.exam_start_date
                                ? `${cycle.exam_start_date} → ${cycle.exam_end_date ?? cycle.exam_start_date}`
                                : 'Awaiting Official Notification'}
                            </span>
                          </p>
                          <p>Status: {cycle.status}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 6: OFFICIAL SOURCES DIRECTORY */}
            {activeTab === 'sources' && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <Globe className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Official Source Directory
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {officialSourceDirectory.map((src) => (
                    <Card key={src.url + src.title} className="hover:shadow-md">
                      <CardHeader>
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <VerificationBadge status={src.status} />
                          {src.lastChecked && (
                            <span className="font-mono text-[11px] text-slate-500">
                              Checked: {src.lastChecked}
                            </span>
                          )}
                        </div>
                        <CardTitle className="text-base">{src.title}</CardTitle>
                        <CardDescription>{src.organization}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex items-center justify-between gap-3">
                        <span className="truncate font-mono text-xs text-slate-500">
                          {src.url}
                        </span>
                        <Button variant="outline" size="sm" asChild className="shrink-0">
                          <a href={src.url} target="_blank" rel="noreferrer">
                            Visit <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Governance Callout Footer */}
        <Card className="border-indigo-200/90 bg-white/95 shadow-sm dark:border-indigo-800/70 dark:bg-[#0D1320]">
          <CardContent className="flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="flex items-start gap-4 sm:items-center">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-950/80 dark:text-indigo-400 dark:ring-indigo-800/70">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Administering UGC NET 2027 updates?
                </p>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Super Admins and Admins verify and publish official NTA notices from the Admin
                  Exam Info module.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="min-h-[42px] w-full shrink-0 px-5 sm:w-auto">
              <Link to="/login">Sign in to Manage</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
