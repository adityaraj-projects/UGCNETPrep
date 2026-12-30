import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  PlayCircle,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoDataNotice } from '../../components/common/DemoDataNotice';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Progress } from '../../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import { parseYouTubeUrl } from '../../lib/youtube';
import {
  listMaterialBookmarks,
  listMaterialReadingProgress,
  toggleMaterialBookmark,
  upsertMaterialReadingProgress,
} from '../../services/materialProgressService';
import {
  createSignedMaterialUrl,
  listMaterialCategories,
  listStudyMaterials,
  type StudyMaterialRow,
} from '../../services/materialService';
import { fetchStudentSyllabusTree } from '../../services/syllabusService';
import {
  listVideoLearningProgress,
  recordVideoOpened,
  toggleVideoCompleted,
} from '../../services/videoProgressService';
import {
  listYouTubeResources,
  type YouTubeResourceRow,
} from '../../services/youtubeLearningService';

export function StudentResourcesPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'materials' | 'youtube'>('materials');
  const [searchTerm, setSearchTerm] = useState('');
  const [paperFilter, setPaperFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [fileTypeFilter, setFileTypeFilter] = useState('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Reader modal state
  const [activeMaterial, setActiveMaterial] = useState<StudyMaterialRow | null>(null);
  const [signedViewerUrl, setSignedViewerUrl] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomPct, setZoomPct] = useState(100);

  // Video player modal state
  const [activeVideo, setActiveVideo] = useState<YouTubeResourceRow | null>(null);

  const treeQuery = useQuery({
    queryKey: ['student', 'syllabus', user?.paper2SubjectId ?? 'all'],
    queryFn: () => fetchStudentSyllabusTree(user?.paper2SubjectId),
    enabled: isLiveSupabase,
  });
  const categoriesQuery = useQuery({
    queryKey: ['student', 'material_categories'],
    queryFn: listMaterialCategories,
    enabled: isLiveSupabase,
  });
  const materialsQuery = useQuery({
    queryKey: ['student', 'study_materials'],
    queryFn: () => listStudyMaterials({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });
  const readingQuery = useQuery({
    queryKey: ['student', 'material_reading_progress', user?.id],
    queryFn: () => listMaterialReadingProgress(user!.id),
    enabled: isLiveSupabase,
  });
  const bookmarksQuery = useQuery({
    queryKey: ['student', 'material_bookmarks', user?.id],
    queryFn: () => listMaterialBookmarks(user!.id),
    enabled: isLiveSupabase,
  });

  const videosQuery = useQuery({
    queryKey: ['student', 'youtube_resources'],
    queryFn: () => listYouTubeResources({ onlyPublished: true }),
    enabled: isLiveSupabase,
  });
  const videoProgressQuery = useQuery({
    queryKey: ['student', 'video_learning_progress', user?.id],
    queryFn: () => listVideoLearningProgress(user!.id),
    enabled: isLiveSupabase,
  });

  const readingMutation = useMutation({
    mutationFn: (params: {
      materialId: string;
      lastOpenedPage: number;
      totalPages: number | null;
      isCompleted?: boolean;
    }) =>
      upsertMaterialReadingProgress({
        userId: user!.id,
        ...params,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'material_reading_progress', user?.id] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: (params: { materialId: string; currentlyBookmarked: boolean }) =>
      toggleMaterialBookmark({ userId: user!.id, ...params }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'material_bookmarks', user?.id] });
    },
  });

  const videoOpenedMutation = useMutation({
    mutationFn: (video: YouTubeResourceRow) => {
      const existing = (videoProgressQuery.data ?? []).find((v) => v.video_id === video.id);
      return recordVideoOpened({ userId: user!.id, videoId: video.id, existing });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'video_learning_progress', user?.id] });
    },
  });

  const videoCompleteMutation = useMutation({
    mutationFn: ({ videoId, isCompleted }: { videoId: string; isCompleted: boolean }) => {
      const existing = (videoProgressQuery.data ?? []).find((v) => v.video_id === videoId);
      return toggleVideoCompleted({ userId: user!.id, videoId, isCompleted, existing });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'video_learning_progress', user?.id] });
    },
  });

  const readingMap = new Map((readingQuery.data ?? []).map((r) => [r.material_id, r]));
  const bookmarkSet = new Set((bookmarksQuery.data ?? []).map((b) => b.material_id));
  const videoProgressMap = new Map((videoProgressQuery.data ?? []).map((v) => [v.video_id, v]));
  const activeMaterialRequestRef = useRef<{ requestId: number; materialId: string | null }>({
    requestId: 0,
    materialId: null,
  });

  const handleOpenMaterial = async (material: StudyMaterialRow) => {
    const requestId = activeMaterialRequestRef.current.requestId + 1;
    activeMaterialRequestRef.current = { requestId, materialId: material.id };

    setActiveMaterial(material);
    setViewerError(null);
    setSignedViewerUrl(null);
    setZoomPct(100);
    const existing = readingMap.get(material.id);
    const startPage = existing?.last_opened_page ?? 1;
    setCurrentPage(startPage);

    if (isLiveSupabase) {
      readingMutation.mutate({
        materialId: material.id,
        lastOpenedPage: startPage,
        totalPages: material.total_pages,
        isCompleted: existing?.is_completed,
      });

      if (material.storage_path) {
        try {
          const url = await createSignedMaterialUrl(material.id, 300);
          if (
            activeMaterialRequestRef.current.requestId !== requestId ||
            activeMaterialRequestRef.current.materialId !== material.id
          ) {
            return;
          }
          setSignedViewerUrl(url);
        } catch (err) {
          if (
            activeMaterialRequestRef.current.requestId !== requestId ||
            activeMaterialRequestRef.current.materialId !== material.id
          ) {
            return;
          }
          setViewerError(err instanceof Error ? err.message : 'Unable to generate signed URL');
        }
      } else if (material.external_url) {
        setSignedViewerUrl(material.external_url);
      }
    }
  };

  const handlePageStep = (nextPage: number) => {
    if (!activeMaterial) return;
    const bounded = Math.max(1, activeMaterial.total_pages ? Math.min(activeMaterial.total_pages, nextPage) : nextPage);
    setCurrentPage(bounded);
    if (isLiveSupabase) {
      readingMutation.mutate({
        materialId: activeMaterial.id,
        lastOpenedPage: bounded,
        totalPages: activeMaterial.total_pages,
      });
    }
  };

  const handleOpenVideo = (video: YouTubeResourceRow) => {
    setActiveVideo(video);
    if (isLiveSupabase) {
      videoOpenedMutation.mutate(video);
    }
  };

  const papers = treeQuery.data?.papers ?? [];
  const units = treeQuery.data?.units ?? [];
  const topics = treeQuery.data?.topics ?? [];
  const q = searchTerm.trim().toLowerCase();

  const filteredMaterials = (materialsQuery.data ?? []).filter((m) => {
    if (paperFilter !== 'all' && m.paper_id !== paperFilter) return false;
    if (unitFilter !== 'all' && m.unit_id !== unitFilter) return false;
    if (topicFilter !== 'all' && m.topic_id !== topicFilter) return false;
    if (categoryFilter !== 'all' && m.category_id !== categoryFilter) return false;
    if (fileTypeFilter !== 'all' && m.file_type.toLowerCase() !== fileTypeFilter) return false;
    if (bookmarkedOnly && !bookmarkSet.has(m.id)) return false;
    if (q && !m.title.toLowerCase().includes(q)) return false;
    return true;
  });

  const filteredVideos = (videosQuery.data ?? []).filter((v) => {
    if (paperFilter !== 'all' && v.paper_id !== paperFilter) return false;
    if (unitFilter !== 'all' && v.unit_id !== unitFilter) return false;
    if (topicFilter !== 'all' && v.topic_id !== topicFilter) return false;
    if (q && !v.title.toLowerCase().includes(q) && !(v.playlist_title ?? '').toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const continueMaterials = (materialsQuery.data ?? []).filter((m) => {
    const p = readingMap.get(m.id);
    return p && !p.is_completed;
  });

  const nextRecommendedVideos = (videosQuery.data ?? [])
    .filter((v) => !videoProgressMap.get(v.id)?.is_completed)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 4 · Learning Hub"
        title="Study Material Library & YouTube Learning Center"
        description="Browse unit-organized PDFs and study notes with persistent reading progress, or learn from curated official YouTube lectures."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/student">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      {!isLiveSupabase && (
        <DemoDataNotice label="Demo Learning Hub Notice — Live Supabase Storage signed PDFs, reading progress, bookmarks, and YouTube tracking activate automatically when Supabase is configured and signed in with a real Student account." />
      )}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="materials">
            Study Material Library ({materialsQuery.data?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="youtube">
            YouTube Learning Center ({videosQuery.data?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        {/* Shared Syllabus Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title or playlist..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter by paper"
            value={paperFilter}
            onChange={(e) => setPaperFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Papers</option>
            {papers.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
          <select
            aria-label="Filter by unit"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Units</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>Unit {u.unit_number}: {u.title}</option>
            ))}
          </select>
          <select
            aria-label="Filter by topic"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>

          {activeTab === 'materials' && (
            <>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Categories</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                aria-label="Filter by file type"
                value={fileTypeFilter}
                onChange={(e) => setFileTypeFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Types</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX</option>
                <option value="md">Markdown</option>
              </select>
              <Button
                size="sm"
                variant={bookmarkedOnly ? 'default' : 'outline'}
                onClick={() => setBookmarkedOnly((p) => !p)}
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                Bookmarked
              </Button>
            </>
          )}
        </div>

        {/* TAB 1: STUDY MATERIALS */}
        <TabsContent value="materials" className="space-y-5">
          {continueMaterials.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Continue Reading</CardTitle>
                <CardDescription>Resume previously opened materials from your last page</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {continueMaterials.slice(0, 3).map((mat) => {
                  const prog = readingMap.get(mat.id)!;
                  return (
                    <div
                      key={mat.id}
                      className="rounded-lg border border-slate-200/80 p-3 dark:border-slate-800"
                    >
                      <p className="text-sm font-semibold">{mat.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Page {prog.last_opened_page}
                        {prog.total_pages ? ` of ${prog.total_pages}` : ''} · {prog.progress_pct}%
                      </p>
                      <Progress value={prog.progress_pct} className="my-2 h-1.5" />
                      <Button size="sm" variant="outline" onClick={() => handleOpenMaterial(mat)}>
                        Resume Reading
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {!isLiveSupabase ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Sign in with a live Supabase Student account to open published study materials and signed PDFs.
              </CardContent>
            </Card>
          ) : materialsQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-xl bg-white dark:bg-slate-900" />
              ))}
            </div>
          ) : filteredMaterials.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No published study materials match your current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMaterials.map((mat) => {
                const prog = readingMap.get(mat.id);
                const isBookmarked = bookmarkSet.has(mat.id);
                return (
                  <Card key={mat.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="blue">{mat.material_type.replace('_', ' ')}</Badge>
                          <Badge variant="neutral">{mat.file_type.toUpperCase()}</Badge>
                          {prog?.is_completed && <Badge variant="emerald">Completed</Badge>}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            bookmarkMutation.mutate({
                              materialId: mat.id,
                              currentlyBookmarked: isBookmarked,
                            })
                          }
                          aria-label="Toggle material bookmark"
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-300 cursor-pointer"
                        >
                          {isBookmarked ? (
                            <BookmarkCheck className="h-4 w-4 text-indigo-600" />
                          ) : (
                            <Bookmark className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <CardTitle className="mt-1 flex items-center gap-2 text-base">
                        <FileText className="h-4 w-4 text-indigo-600" />
                        {mat.title}
                      </CardTitle>
                      {mat.description && <CardDescription>{mat.description}</CardDescription>}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {prog && (
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                            <span>Page {prog.last_opened_page}</span>
                            <span className="font-mono">{prog.progress_pct}%</span>
                          </div>
                          <Progress value={prog.progress_pct} className="h-1.5" />
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => handleOpenMaterial(mat)}>
                          {prog ? 'Continue Reading' : 'Open Material'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: YOUTUBE LEARNING CENTER */}
        <TabsContent value="youtube" className="space-y-5">
          {nextRecommendedVideos.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Recommended Next Lectures</CardTitle>
                <CardDescription>Ordered by lecture sequence across your active syllabus</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                {nextRecommendedVideos.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => handleOpenVideo(vid)}
                    className="rounded-xl border border-slate-200/80 p-3 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/45 hover:shadow-xs dark:border-slate-800 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 cursor-pointer"
                  >
                    <Badge variant="indigo" className="mb-1.5">Seq #{vid.lecture_sequence}</Badge>
                    <p className="text-sm font-semibold">{vid.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{vid.channel_name ?? 'YouTube'}</p>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}

          {!isLiveSupabase ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                Sign in with a live Supabase Student account to browse and track YouTube lectures.
              </CardContent>
            </Card>
          ) : filteredVideos.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No published YouTube lectures match your filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((vid) => {
                const prog = videoProgressMap.get(vid.id);
                return (
                  <Card key={vid.id} className="flex flex-col justify-between overflow-hidden">
                    {vid.thumbnail_url && (
                      <img
                        src={vid.thumbnail_url}
                        alt={vid.title}
                        className="h-40 w-full object-cover"
                      />
                    )}
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <Badge variant="indigo">#{vid.lecture_sequence}</Badge>
                        {prog?.is_completed ? (
                          <Badge variant="emerald">Completed</Badge>
                        ) : prog ? (
                          <Badge variant="blue">Opened ({prog.opened_count}x)</Badge>
                        ) : null}
                      </div>
                      <CardTitle className="mt-1 text-base">{vid.title}</CardTitle>
                      <CardDescription>
                        {vid.channel_name ?? 'YouTube'} {vid.faculty_name ? `· ${vid.faculty_name}` : ''}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => handleOpenVideo(vid)}>
                        <PlayCircle className="h-4 w-4" />
                        Watch Lecture
                      </Button>
                      <Button
                        size="sm"
                        variant={prog?.is_completed ? 'outline' : 'subtle'}
                        onClick={() =>
                          videoCompleteMutation.mutate({
                            videoId: vid.id,
                            isCompleted: !prog?.is_completed,
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {prog?.is_completed ? 'Completed' : 'Mark Complete'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* RESPONSIVE PDF / MATERIAL VIEWER MODAL */}
      <Dialog
        open={Boolean(activeMaterial)}
        onOpenChange={(open) => {
          if (!open) {
            activeMaterialRequestRef.current = {
              requestId: activeMaterialRequestRef.current.requestId + 1,
              materialId: null,
            };
            setActiveMaterial(null);
            setSignedViewerUrl(null);
            setViewerError(null);
          }
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{activeMaterial?.title}</DialogTitle>
            <DialogDescription>
              Signed private access · Progress updates automatically as you navigate pages.
            </DialogDescription>
          </DialogHeader>

          {activeMaterial && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => handlePageStep(currentPage - 1)} disabled={currentPage <= 1}>
                    Prev Page
                  </Button>
                  <span className="font-mono">
                    Page {currentPage}
                    {activeMaterial.total_pages ? ` / ${activeMaterial.total_pages}` : ''}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => handlePageStep(currentPage + 1)}>
                    Next Page
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="icon" variant="outline" onClick={() => setZoomPct((z) => Math.max(75, z - 25))} aria-label="Zoom out">
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="font-mono">{zoomPct}%</span>
                  <Button size="icon" variant="outline" onClick={() => setZoomPct((z) => Math.min(150, z + 25))} aria-label="Zoom in">
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() =>
                      isLiveSupabase &&
                      readingMutation.mutate({
                        materialId: activeMaterial.id,
                        lastOpenedPage: currentPage,
                        totalPages: activeMaterial.total_pages,
                        isCompleted: true,
                      })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Finished
                  </Button>

                  {activeMaterial.is_downloadable && signedViewerUrl && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={signedViewerUrl} target="_blank" rel="noreferrer" download>
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              {viewerError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                  {viewerError}
                </div>
              ) : signedViewerUrl ? (
                <div className="overflow-auto rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <iframe
                    title={activeMaterial.title}
                    src={`${signedViewerUrl}#page=${currentPage}`}
                    style={{ width: `${zoomPct}%`, minHeight: '60vh' }}
                    className="mx-auto block bg-white"
                  />
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-slate-500">
                  Generating signed document access...
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* OFFICIAL YOUTUBE EMBED MODAL */}
      <Dialog
        open={Boolean(activeVideo)}
        onOpenChange={(open) => {
          if (!open) setActiveVideo(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{activeVideo?.title}</DialogTitle>
            <DialogDescription>
              Embedded via official YouTube privacy-enhanced player (youtube-nocookie.com).
            </DialogDescription>
          </DialogHeader>
          {activeVideo && (() => {
            const parsed = parseYouTubeUrl(activeVideo.youtube_url);
            return (
              <div className="space-y-3">
                {parsed.embedUrl ? (
                  <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                    <iframe
                      title={activeVideo.title}
                      src={parsed.embedUrl}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <p className="text-xs text-rose-600">Invalid YouTube embed URL.</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={activeVideo.youtube_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                  >
                    Watch on YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    size="sm"
                    onClick={() =>
                      isLiveSupabase &&
                      videoCompleteMutation.mutate({
                        videoId: activeVideo.id,
                        isCompleted: !videoProgressMap.get(activeVideo.id)?.is_completed,
                      })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {videoProgressMap.get(activeVideo.id)?.is_completed
                      ? 'Marked Completed'
                      : 'Mark Lecture Completed'}
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
