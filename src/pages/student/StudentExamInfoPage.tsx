import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { VerificationBadge } from '../../components/common/VerificationBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';
import { fetchPublicExaminationPortalData } from '../../services/examService';
import type { VerificationStatus } from '../../types/domain';

export function StudentExamInfoPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['student-exam-info'],
    queryFn: fetchPublicExaminationPortalData,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={user?.targetCycle ?? 'UGC NET / JRF 2027'}
        title="Official Examination Information & Eligibility"
        description="Live verified examination cycles, eligibility provisions, examination patterns, and official NTA notices."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/student">
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href="https://ugcnet.nta.ac.in/" target="_blank" rel="noreferrer">
                NTA Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        }
      />

      {!isLiveSupabase && (
        <DemoDataNotice label="Showing reference examination framework because you are in Demo Mode or Supabase is not configured." />
      )}

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          Unable to load exam information: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Cycles */}
          {(data?.cycles ?? []).length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {data?.cycles.map((cycle) => (
                <Card key={cycle.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <VerificationBadge status={cycle.verification_status as VerificationStatus} />
                      <span className="font-mono text-xs text-slate-500">{cycle.code}</span>
                    </div>
                    <CardTitle className="mt-1">{cycle.name}</CardTitle>
                    <CardDescription>
                      {cycle.is_dates_confirmed && cycle.exam_start_date
                        ? `Exam Window: ${cycle.exam_start_date} – ${cycle.exam_end_date ?? cycle.exam_start_date}`
                        : 'Official 2027 dates pending NTA announcement'}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}

          {/* Eligibility & Patterns */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Eligibility Criteria
                </CardTitle>
                <CardDescription>Source-attributed eligibility &amp; JRF age rules</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(data?.eligibility ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    2027 eligibility criteria await official NTA Information Bulletin confirmation.
                  </p>
                ) : (
                  data?.eligibility.map((item) => (
                    <div key={item.id} className="rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <VerificationBadge status={item.verification_status as VerificationStatus} />
                        <Badge variant="blue">{item.criterion_type.replace('_', ' ')}</Badge>
                      </div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Examination Pattern &amp; Official Info
                </CardTitle>
                <CardDescription>Cycle-configured marking scheme &amp; guidance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(data?.patterns ?? []).map((pattern) => (
                  <div key={pattern.id} className="rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <VerificationBadge status={pattern.verification_status as VerificationStatus} />
                      <Badge variant="indigo">
                        {pattern.paper_number === 0 ? 'Combined' : `Paper ${pattern.paper_number}`}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold">{pattern.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{pattern.marking_scheme_summary}</p>
                  </div>
                ))}

                {(data?.information ?? []).map((info) => (
                  <div key={info.id} className="rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <VerificationBadge status={info.verificationStatus} />
                    </div>
                    <p className="text-sm font-semibold">{info.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{info.summary}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
