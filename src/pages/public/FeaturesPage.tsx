import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';

type FeatureDomain = 'all' | 'learning' | 'assessment' | 'planning' | 'admin';

const FEATURE_CATALOG: {
  id: string;
  title: string;
  domain: Exclude<FeatureDomain, 'all'>;
  phase: string;
  summary: string;
  highlights: string[];
}[] = [
  {
    id: 'f-syllabus',
    title: '6-Level Hierarchical Syllabus',
    domain: 'learning',
    phase: 'Phase 1–3',
    summary: 'Examination → Subject → Paper → Unit → Topic → Subtopic with configurable Paper 2.',
    highlights: ['Not Started / In Progress / Completed / Needs Revision / Mastered', 'Transparent progress weights'],
  },
  {
    id: 'f-resources',
    title: 'Study Materials & Embedded YouTube Center',
    domain: 'learning',
    phase: 'Phase 4',
    summary: 'Organized PDF notes, formula sheets, and official YouTube embeds with watch tracking.',
    highlights: ['Reading progress & bookmarks', 'Zero unauthorized video redistribution'],
  },
  {
    id: 'f-pyq',
    title: 'PYQ Archive & 7-Type MCQ Engine',
    domain: 'assessment',
    phase: 'Phase 4–5',
    summary: 'Year-tagged PYQs plus Assertion-Reason, Match the Following, DI, and Comprehension.',
    highlights: ['Mark for review & auto-save', 'Incorrect-question revision lists'],
  },
  {
    id: 'f-mock',
    title: 'Configurable Mock Exam Simulator',
    domain: 'assessment',
    phase: 'Phase 5',
    summary: 'Paper 1, Paper 2, and Full-Length mock tests with dynamic scoring rules.',
    highlights: ['Question palette & countdown timer', 'Detailed post-test review'],
  },
  {
    id: 'f-planner',
    title: 'Personalized Study Planner & Spaced Revision',
    domain: 'planning',
    phase: 'Phase 6',
    summary: 'Daily/weekly targets, study streaks, missed-task rescheduling, and revision intervals.',
    highlights: ['Post-revision accuracy tracking', 'Admin-published study templates'],
  },
  {
    id: 'f-admin',
    title: '22-Module Admin & Official Policy Console',
    domain: 'admin',
    phase: 'Phase 1–3',
    summary: 'Full Draft → Review → Publish → Archive lifecycle and NTA bulletin verification.',
    highlights: ['RBAC + PostgreSQL RLS', 'Dual-hat Super Admin to Student switcher'],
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
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Platform Capabilities"
        title="Every module engineered for measurable UGC NET & JRF progress"
        description="Filter the NETPrep capability architecture across learning, assessment, study planning, and administrative governance."
        actions={
          <Button asChild>
            <Link to="/register">Start Free Workspace</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter features by domain">
        {FILTERS.map((filter) => (
          <Button
            key={filter.id}
            size="sm"
            variant={selectedDomain === filter.id ? 'default' : 'outline'}
            onClick={() => setSelectedDomain(filter.id)}
          >
            {filter.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visibleFeatures.map((feature) => (
          <Card key={feature.id} className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                <Badge variant="indigo">{feature.phase}</Badge>
                <span className="text-xs font-medium capitalize text-slate-400">
                  {feature.domain}
                </span>
              </div>
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.summary}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                {feature.highlights.map((point) => (
                  <li key={point}>• {point}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
