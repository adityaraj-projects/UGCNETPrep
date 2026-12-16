import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../contexts/AuthContext';

interface AdminModuleSpec {
  eyebrow: string;
  title: string;
  description: string;
  targetPhase: string;
  modulesIncluded: string[];
  workflowCapabilities: string[];
}

const ADMIN_MODULE_SPECS: Record<string, AdminModuleSpec> = {
  'exam-info': {
    eyebrow: 'Admin Modules 2–5',
    title: 'Examination Info, Official Notifications, Eligibility & Patterns',
    description:
      'Maintain NTA source URLs, publication dates, verification status, eligibility criteria, and configurable exam patterns.',
    targetPhase: 'Phase 3',
    modulesIncluded: [
      'Examination Information Management',
      'Official Notifications Management',
      'Eligibility and Criteria Management',
      'Exam Pattern Management',
    ],
    workflowCapabilities: [
      'Draft → Review → Publish → Archive lifecycle with source verification mandatory',
      'Strict separation of verified official NTA documents vs. educational guidance',
      'Configurable scoring rules & paper structure per examination cycle',
    ],
  },
  syllabus: {
    eyebrow: 'Admin Modules 6–9',
    title: 'Syllabus, Subjects, Units, Topics & Subtopics',
    description:
      'Build and publish the 6-level curriculum hierarchy and configure active Paper 2 subjects.',
    targetPhase: 'Phase 3',
    modulesIncluded: [
      'Syllabus Management',
      'Subject Management (Configurable Paper 2)',
      'Unit Management',
      'Topic and Subtopic Management',
    ],
    workflowCapabilities: [
      'Configure Paper 2 subject without hardcoded subject assumptions',
      'Attach difficulty level, estimated study hours, and completion criteria per topic',
      'Bulk unit/topic ordering and status workflows',
    ],
  },
  content: {
    eyebrow: 'Admin Modules 10–11',
    title: 'Study Material Library & YouTube Video Management',
    description:
      'Upload PDF study notes, formula sheets, and organize official YouTube embeds by unit and topic.',
    targetPhase: 'Phase 4',
    modulesIncluded: ['Study Material Management', 'YouTube Video Management'],
    workflowCapabilities: [
      'Supabase Storage signed access & download permissions in Phase 2–4',
      'Official YouTube URL embedding with faculty, language, and duration metadata',
      'Search, filter, sort, pagination, and bulk status updates',
    ],
  },
  assessments: {
    eyebrow: 'Admin Modules 12–15',
    title: 'PYQ Management, MCQ Bank, Mock Tests & Assignments',
    description:
      'Author, import, validate, and publish year-tagged PYQs, 7-format MCQs, and configurable mock exams.',
    targetPhase: 'Phase 4–5',
    modulesIncluded: [
      'PYQ Management',
      'MCQ Question Bank',
      'Mock Test Management',
      'Assignment Management',
    ],
    workflowCapabilities: [
      'Pre-publish validation for structured PYQ/MCQ imports',
      'Protected answer keys enforced via PostgreSQL RLS & Edge Functions',
      'Configurable exam timer, negative/positive marking, and question palettes',
    ],
  },
  operations: {
    eyebrow: 'Admin Modules 16–18',
    title: 'Study Plans, Revision Engine & Student Progress Oversight',
    description:
      'Publish recommended study plans, configure spaced repetition intervals, and review progress formulas.',
    targetPhase: 'Phase 6',
    modulesIncluded: [
      'Study Plan Management',
      'Revision Management',
      'Student Progress Management',
    ],
    workflowCapabilities: [
      'Configurable weighted progress formulas (never arbitrary percentages)',
      'Spaced repetition interval presets and reminder triggers',
      'Recommended 2027 study roadmap templates',
    ],
  },
  analytics: {
    eyebrow: 'Admin Module 19',
    title: 'Analytics & Reports',
    description:
      'Monitor cohort and individual performance trends, question difficulty calibration, and content engagement.',
    targetPhase: 'Phase 7',
    modulesIncluded: ['Analytics and Reports'],
    workflowCapabilities: [
      'Accuracy distribution across Paper 1 and Paper 2 units',
      'PYQ coverage vs. mock readiness diagnostics',
      'Exportable summary reports',
    ],
  },
  'ai-config': {
    eyebrow: 'Admin Module 20',
    title: 'AI Configuration & Review Gates',
    description:
      'Configure server-side AI providers, prompt policies, and mandatory human review gates before publication.',
    targetPhase: 'Phase 9',
    modulesIncluded: ['AI Configuration'],
    workflowCapabilities: [
      'API keys stored strictly server-side (never exposed in frontend bundles)',
      'Modular optional toggle for AI Doubt Assistant & Explanation Drafting',
      'Human Admin approval mandatory before any AI-drafted content publishes',
    ],
  },
  users: {
    eyebrow: 'Admin Module 21',
    title: 'Users & Role-Based Access Control',
    description:
      'Manage Super Admin, Admin, Student, and future Manager / Content Editor roles.',
    targetPhase: 'Phase 2',
    modulesIncluded: ['User Management'],
    workflowCapabilities: [
      'Phase 1–2 roles: Super Admin, Admin, Student',
      'Extensible schema for Manager and Content Editor roles',
      'Supabase Auth + PostgreSQL RLS policy enforcement',
    ],
  },
  settings: {
    eyebrow: 'Admin Module 22',
    title: 'Application Settings & Paper 2 Configuration',
    description:
      'Configure active examination cycle, Paper 2 subject, and platform-wide progress weights.',
    targetPhase: 'Phase 2',
    modulesIncluded: ['Application Settings'],
    workflowCapabilities: [
      'Default Paper 2 subject configuration (live in Phase 1 below)',
      'Progress weight calibration and verification reminders',
      'Future SET / multi-exam expansion toggles',
    ],
  },
};

export function AdminModulePage({ moduleKey }: { moduleKey: keyof typeof ADMIN_MODULE_SPECS }) {
  const { user, updatePaper2Subject } = useAuth();
  const [subjectInput, setSubjectInput] = useState(user?.paper2Subject ?? '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const spec = ADMIN_MODULE_SPECS[moduleKey];

  const handleSaveSubject = () => {
    if (subjectInput.trim().length >= 2) {
      updatePaper2Subject(subjectInput.trim());
      setSavedNotice(true);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={spec.eyebrow}
        title={spec.title}
        description={spec.description}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
        }
      />

      <DemoDataNotice
        label={`Phase 1 Admin Route Active — Persistent database operations and RLS for this module are scheduled for ${spec.targetPhase}.`}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Included Admin Modules</CardTitle>
              <Badge variant="indigo">{spec.targetPhase}</Badge>
            </div>
            <CardDescription>
              Every CRUD module supports Draft, Review, Publish, Archive, Search, Filter &amp;
              destructive confirmation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {spec.modulesIncluded.map((mod) => (
                <Badge key={mod} variant="blue">
                  {mod}
                </Badge>
              ))}
            </div>
            <div className="space-y-2.5">
              {spec.workflowCapabilities.map((cap) => (
                <div
                  key={cap}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-3 text-sm dark:border-slate-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-slate-700 dark:text-slate-300">{cap}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {moduleKey === 'syllabus' || moduleKey === 'settings'
                ? 'Live Paper 2 Subject Configurator'
                : 'Governance Controls'}
            </CardTitle>
            <CardDescription>
              {moduleKey === 'syllabus' || moduleKey === 'settings'
                ? 'Update the configurable Paper 2 subject reflected across Student & Admin views.'
                : 'Test destructive operation guardrails or switch workspaces.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(moduleKey === 'syllabus' || moduleKey === 'settings') && (
              <div className="space-y-2.5">
                <Input
                  value={subjectInput}
                  onChange={(e) => {
                    setSubjectInput(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Enter Paper 2 subject name"
                />
                <Button onClick={handleSaveSubject} className="w-full">
                  Apply Paper 2 Subject
                </Button>
                {savedNotice && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Updated active Paper 2 subject to &ldquo;{subjectInput}&rdquo;.
                  </p>
                )}
              </div>
            )}

            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => setConfirmOpen(true)}
            >
              Verify Destructive Confirmation Dialog
            </Button>
            <Button variant="outline" asChild className="w-full justify-start">
              <Link to="/student">Switch to Student Preparation Panel</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Administrative Action"
        description="Destructive changes in NETPrep require explicit confirmation and audit logging. No demo records were altered."
        confirmLabel="Acknowledge"
        onConfirm={() => {}}
      />
    </div>
  );
}
