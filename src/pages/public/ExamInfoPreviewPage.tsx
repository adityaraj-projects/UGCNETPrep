import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bell, BookOpenCheck, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { fetchPublicExaminationPortalData } from '../../services/examService';
import type { VerificationStatus } from '../../types/domain';

type PortalSection = 'all' | 'overview' | 'eligibility' | 'patterns' | 'notifications';

export function ExamInfoPreviewPage() {
  const [section, setSection] = useState<PortalSection>('all');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-exam-portal'],
    queryFn: fetchPublicExaminationPortalData,
  });

  const cycles = data?.cycles ?? [];
  const information = data?.information ?? [];
  const eligibility = data?.eligibility ?? [];
  const patterns = data?.patterns ?? [];
  const notifications = data?.notifications ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Examination Information Center"
        title="UGC NET & JRF 2027 — Official Reference & Verification Portal"
        description="Official eligibility criteria, examination patterns, cycles, and NTA notifications are sourced exclusively from official documents and clearly marked when pending 2027 release."
        actions={
          <Button asChild variant="outline">
            <a href="https://ugcnet.nta.ac.in/" target="_blank" rel="noreferrer">
              Official NTA Portal
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        }
      />

      {data?.sourceMode === 'demo_fallback' && (
        <DemoDataNotice label="Showing static Phase 1 reference framework because Supabase environment variables are not configured. When connected to Supabase, this portal renders live published cycles, eligibility, patterns, and NTA notifications." />
      )}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-semibold">2027 Cycle Verification Policy</p>
          <p className="text-xs leading-relaxed">
            Unverified or pending 2027 dates, eligibility amendments, and cut-offs are never presented
            as officially confirmed. Always verify the badge status and source URL on each entry.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Sections' },
          { id: 'overview', label: 'Overview & Cycles' },
          { id: 'eligibility', label: 'Eligibility' },
          { id: 'patterns', label: 'Exam Patterns' },
          { id: 'notifications', label: 'Official Notices' },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={section === tab.id ? 'default' : 'outline'}
            onClick={() => setSection(tab.id as PortalSection)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          Failed to load examination portal data:{' '}
          {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Cycles + Overview */}
          {(section === 'all' || section === 'overview') && (
            <section className="space-y-4">
              {cycles.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {cycles.map((cycle) => (
                    <Card key={cycle.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <VerificationBadge status={cycle.verification_status as VerificationStatus} />
                          <span className="font-mono text-xs text-slate-500">{cycle.code}</span>
                        </div>
                        <CardTitle className="mt-1">{cycle.name}</CardTitle>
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

              <div className="grid gap-5 md:grid-cols-2">
                {information.map((record) => (
                  <Card key={record.id} className="flex flex-col justify-between">
                    <CardHeader>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <VerificationBadge status={record.verificationStatus} />
                        <Badge variant="neutral">{record.applicableCycle}</Badge>
                      </div>
                      <CardTitle className="flex items-center gap-2">
                        <FileCheck2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        {record.title}
                      </CardTitle>
                      <CardDescription>{record.summary}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {record.details.map((line) => (
                          <li key={line}>• {line}</li>
                        ))}
                      </ul>
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            Source: {record.sourceTitle}
                          </span>
                          <a
                            href={record.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Verify URL
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <p className="mt-1">
                          Last checked: <span className="font-mono">{record.lastVerifiedDate}</span> ·
                          Bulletin Date: {record.publicationDate ?? 'Pending 2027 Release'}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Eligibility Criteria */}
          {(section === 'all' || section === 'eligibility') && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                Eligibility Criteria
              </h2>
              {eligibility.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-slate-500">
                    Eligibility rules for the 2027 cycle await official NTA Information Bulletin
                    verification.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {eligibility.map((item) => (
                    <Card key={item.id}>
                      <CardHeader>
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <VerificationBadge status={item.verification_status as VerificationStatus} />
                          <Badge variant="blue">{item.criterion_type.replace('_', ' ')}</Badge>
                        </div>
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>{item.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs text-slate-500">
                        {item.applicable_conditions && (
                          <p>Conditions: {item.applicable_conditions}</p>
                        )}
                        <p>
                          Verified: <span className="font-mono">{item.last_verified_date}</span> ·{' '}
                          {item.source_organization}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Examination Patterns */}
          {(section === 'all' || section === 'patterns') && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                <BookOpenCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                Examination Pattern
              </h2>
              {patterns.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-slate-500">
                    Cycle-specific 2027 examination pattern details await official NTA bulletin confirmation.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {patterns.map((pattern) => (
                    <Card key={pattern.id}>
                      <CardHeader>
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <VerificationBadge status={pattern.verification_status as VerificationStatus} />
                          <Badge variant="indigo">
                            {pattern.paper_number === 0 ? 'Combined' : `Paper ${pattern.paper_number}`}
                          </Badge>
                        </div>
                        <CardTitle className="text-base">{pattern.title}</CardTitle>
                        <CardDescription>{pattern.marking_scheme_summary}</CardDescription>
                      </CardHeader>
                      <CardContent className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <div>Mode: {pattern.exam_mode}</div>
                        <div>Duration: {pattern.duration_minutes ? `${pattern.duration_minutes} mins` : 'Pending'}</div>
                        <div>Questions: {pattern.question_count ?? 'Pending'}</div>
                        <div>Max Marks: {pattern.max_marks ?? 'Pending'}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Official Notifications */}
          {(section === 'all' || section === 'notifications') && notifications.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                Official NTA Notifications
              </h2>
              <div className="space-y-3">
                {notifications.map((notice) => (
                  <Card key={notice.id}>
                    <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <VerificationBadge status={notice.verification_status as VerificationStatus} />
                          <Badge variant="neutral">{notice.category.replace('_', ' ')}</Badge>
                        </div>
                        <p className="font-semibold">{notice.title}</p>
                        <p className="text-xs text-slate-500">{notice.summary}</p>
                      </div>
                      {notice.official_url && (
                        <Button variant="outline" size="sm" asChild className="shrink-0">
                          <a href={notice.official_url} target="_blank" rel="noreferrer">
                            Source <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Administering UGC NET 2027 updates?
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Super Admins and Admins verify and publish official NTA notices from the Admin Exam Info module.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/login">Sign in to Manage</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
