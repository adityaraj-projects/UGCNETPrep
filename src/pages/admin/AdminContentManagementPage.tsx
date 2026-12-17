import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Edit2,
  EyeOff,
  FileText,
  Globe,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  CrudAlertBanner,
  PaginationBar,
  PersistenceModeBanner,
} from '../../components/admin/AdminCrudFeedback';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../contexts/AuthContext';
import type { AppRoleDb } from '../../lib/supabase/types';
import {
  materialCategorySchema,
  studyMaterialSchema,
  validateMaterialFile,
  youtubeResourceSchema,
  type MaterialCategoryFormValues,
  type StudyMaterialFormValues,
  type YouTubeResourceFormValues,
} from '../../lib/validation';
import { logAdminActivity } from '../../services/adminService';
import { listExamCycles } from '../../services/examService';
import {
  createMaterialCategory,
  createStudyMaterial,
  deleteStudyMaterial,
  listMaterialCategories,
  listStudyMaterials,
  updateStudyMaterial,
  uploadMaterialFileToStorage,
  type StudyMaterialRow,
} from '../../services/materialService';
import {
  listExamSubjects,
  listPapers,
  listSyllabusSubtopics,
  listSyllabusTopics,
  listSyllabusUnits,
} from '../../services/syllabusService';
import {
  createYouTubeResource,
  deleteYouTubeResource,
  listYouTubeResources,
  updateYouTubeResource,
  type YouTubeResourceRow,
} from '../../services/youtubeLearningService';

const PAGE_SIZE = 8;

type DeleteTarget =
  | { kind: 'material'; row: StudyMaterialRow }
  | { kind: 'video'; row: YouTubeResourceRow };

export function AdminContentManagementPage() {
  const { user, isSupabaseReady } = useAuth();
  const isLiveSupabase = Boolean(isSupabaseReady && user && !user.isDemo);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'materials' | 'categories' | 'youtube'>('materials');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [materialDialogOpen, setMaterialDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterialRow | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<YouTubeResourceRow | null>(null);

  // Queries
  const materialsQuery = useQuery({
    queryKey: ['admin', 'study_materials'],
    queryFn: () => listStudyMaterials(),
    enabled: isLiveSupabase,
  });
  const categoriesQuery = useQuery({
    queryKey: ['admin', 'material_categories'],
    queryFn: listMaterialCategories,
    enabled: isLiveSupabase,
  });
  const videosQuery = useQuery({
    queryKey: ['admin', 'youtube_resources'],
    queryFn: () => listYouTubeResources(),
    enabled: isLiveSupabase,
  });
  const cyclesQuery = useQuery({
    queryKey: ['admin', 'exam_cycles'],
    queryFn: listExamCycles,
    enabled: isLiveSupabase,
  });
  const subjectsQuery = useQuery({
    queryKey: ['admin', 'exam_subjects'],
    queryFn: listExamSubjects,
    enabled: isLiveSupabase,
  });
  const papersQuery = useQuery({
    queryKey: ['admin', 'papers'],
    queryFn: listPapers,
    enabled: isLiveSupabase,
  });
  const unitsQuery = useQuery({
    queryKey: ['admin', 'syllabus_units'],
    queryFn: () => listSyllabusUnits(),
    enabled: isLiveSupabase,
  });
  const topicsQuery = useQuery({
    queryKey: ['admin', 'syllabus_topics'],
    queryFn: () => listSyllabusTopics(),
    enabled: isLiveSupabase,
  });
  const subtopicsQuery = useQuery({
    queryKey: ['admin', 'syllabus_subtopics'],
    queryFn: () => listSyllabusSubtopics(),
    enabled: isLiveSupabase,
  });

  const materialForm = useForm({
    resolver: zodResolver(studyMaterialSchema),
    defaultValues: {
      title: '',
      description: '',
      category_id: '',
      exam_cycle_id: '',
      subject_id: '',
      paper_id: '',
      unit_id: '',
      topic_id: '',
      subtopic_id: '',
      material_type: 'pdf_notes' as const,
      file_type: 'pdf',
      external_url: '',
      language: 'English',
      total_pages: '' as unknown as number | '',
      is_downloadable: true,
      visibility: 'authenticated' as const,
      status: 'draft' as const,
    },
  });

  const categoryForm = useForm({
    resolver: zodResolver(materialCategorySchema),
    defaultValues: { name: '', slug: '', description: '' },
  });

  const videoForm = useForm({
    resolver: zodResolver(youtubeResourceSchema),
    defaultValues: {
      title: '',
      description: '',
      youtube_url: '',
      channel_name: '',
      faculty_name: '',
      playlist_id: '',
      playlist_title: '',
      lecture_sequence: 1,
      paper_id: '',
      subject_id: '',
      unit_id: '',
      topic_id: '',
      subtopic_id: '',
      language: 'English',
      status: 'draft' as const,
    },
  });

  const saveMaterialMutation = useMutation({
    mutationFn: async (v: StudyMaterialFormValues) => {
      let storagePath = editingMaterial?.storage_path ?? null;
      let fileSizeBytes = editingMaterial?.file_size_bytes ?? null;
      let fileType = v.file_type;

      if (selectedFile) {
        const uploaded = await uploadMaterialFileToStorage(selectedFile, v.paper_id);
        storagePath = uploaded.storagePath;
        fileSizeBytes = uploaded.fileSizeBytes;
        fileType = uploaded.fileType;
      }

      const base = {
        title: v.title,
        description: v.description || null,
        category_id: v.category_id || null,
        exam_cycle_id: v.exam_cycle_id || null,
        subject_id: v.subject_id || null,
        paper_id: v.paper_id,
        unit_id: v.unit_id || null,
        topic_id: v.topic_id || null,
        subtopic_id: v.subtopic_id || null,
        material_type: v.material_type,
        file_type: fileType,
        file_size_bytes: fileSizeBytes,
        language: v.language,
        total_pages: typeof v.total_pages === 'number' ? v.total_pages : null,
        storage_path: storagePath,
        external_url: v.external_url || null,
        is_downloadable: v.is_downloadable,
        visibility: v.visibility,
        status: v.status,
      };

      return editingMaterial
        ? updateStudyMaterial(editingMaterial.id, base)
        : createStudyMaterial({ ...base, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'study_materials'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editingMaterial ? 'updated' : 'created',
          entityType: 'study_materials',
          entityId: saved.id,
          summary: saved.title,
        }).catch(() => {});
      }
      setMaterialDialogOpen(false);
      setEditingMaterial(null);
      setSelectedFile(null);
      setErrorMsg(null);
      setSuccessMsg(`Study material "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveCategoryMutation = useMutation({
    mutationFn: (v: MaterialCategoryFormValues) =>
      createMaterialCategory({
        name: v.name,
        slug: v.slug,
        description: v.description || null,
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'material_categories'] });
      setCategoryDialogOpen(false);
      categoryForm.reset();
      setSuccessMsg(`Category "${saved.name}" created.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const saveVideoMutation = useMutation({
    mutationFn: async (v: YouTubeResourceFormValues) => {
      const base = {
        title: v.title,
        description: v.description || null,
        youtube_url: v.youtube_url,
        channel_name: v.channel_name || null,
        faculty_name: v.faculty_name || null,
        playlist_id: v.playlist_id || null,
        playlist_title: v.playlist_title || null,
        lecture_sequence: v.lecture_sequence,
        paper_id: v.paper_id,
        subject_id: v.subject_id || null,
        unit_id: v.unit_id || null,
        topic_id: v.topic_id || null,
        subtopic_id: v.subtopic_id || null,
        language: v.language,
        status: v.status,
      };
      return editingVideo
        ? updateYouTubeResource(editingVideo.id, base)
        : createYouTubeResource({ ...base, created_by: user?.id ?? null });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'youtube_resources'] });
      if (user && !user.isDemo) {
        logAdminActivity({
          actorId: user.id,
          actorRole: user.role as AppRoleDb,
          action: editingVideo ? 'updated' : 'created',
          entityType: 'youtube_resources',
          entityId: saved.id,
          summary: saved.title,
        }).catch(() => {});
      }
      setVideoDialogOpen(false);
      setEditingVideo(null);
      setErrorMsg(null);
      setSuccessMsg(`YouTube lecture "${saved.title}" saved.`);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({
      kind,
      id,
      nextStatus,
    }: {
      kind: 'material' | 'video';
      id: string;
      nextStatus: 'published' | 'draft';
    }) => {
      if (kind === 'material') return updateStudyMaterial(id, { status: nextStatus });
      return updateYouTubeResource(id, { status: nextStatus });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setSuccessMsg('Publication visibility updated.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      if (target.kind === 'material') await deleteStudyMaterial(target.row);
      else await deleteYouTubeResource(target.row.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setSuccessMsg('Resource deleted cleanly.');
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const openMaterialModal = (row?: StudyMaterialRow) => {
    setEditingMaterial(row ?? null);
    setSelectedFile(null);
    materialForm.reset({
      title: row?.title ?? '',
      description: row?.description ?? '',
      category_id: row?.category_id ?? '',
      exam_cycle_id: row?.exam_cycle_id ?? cyclesQuery.data?.[0]?.id ?? '',
      subject_id: row?.subject_id ?? '',
      paper_id: row?.paper_id ?? papersQuery.data?.[0]?.id ?? '',
      unit_id: row?.unit_id ?? '',
      topic_id: row?.topic_id ?? '',
      subtopic_id: row?.subtopic_id ?? '',
      material_type: (row?.material_type as StudyMaterialFormValues['material_type']) ?? 'pdf_notes',
      file_type: row?.file_type ?? 'pdf',
      external_url: row?.external_url ?? '',
      language: row?.language ?? 'English',
      total_pages: row?.total_pages ?? '',
      is_downloadable: row?.is_downloadable ?? true,
      visibility: row?.visibility ?? 'authenticated',
      status: row?.status ?? 'draft',
    });
    setMaterialDialogOpen(true);
  };

  const openVideoModal = (row?: YouTubeResourceRow) => {
    setEditingVideo(row ?? null);
    videoForm.reset({
      title: row?.title ?? '',
      description: row?.description ?? '',
      youtube_url: row?.youtube_url ?? '',
      channel_name: row?.channel_name ?? '',
      faculty_name: row?.faculty_name ?? '',
      playlist_id: row?.playlist_id ?? '',
      playlist_title: row?.playlist_title ?? '',
      lecture_sequence: row?.lecture_sequence ?? 1,
      paper_id: row?.paper_id ?? papersQuery.data?.[0]?.id ?? '',
      subject_id: row?.subject_id ?? '',
      unit_id: row?.unit_id ?? '',
      topic_id: row?.topic_id ?? '',
      subtopic_id: row?.subtopic_id ?? '',
      language: row?.language ?? 'English',
      status: row?.status ?? 'draft',
    });
    setVideoDialogOpen(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const filteredMaterials = (materialsQuery.data ?? []).filter(
    (m) =>
      (statusFilter === 'all' || m.status === statusFilter) &&
      (m.title.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q)),
  );
  const filteredVideos = (videosQuery.data ?? []).filter(
    (v) =>
      (statusFilter === 'all' || v.status === statusFilter) &&
      (v.title.toLowerCase().includes(q) || (v.channel_name ?? '').toLowerCase().includes(q)),
  );

  const slicePage = <T,>(items: T[]) => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 4 Admin CRUD · Learning Resources"
        title="Study Material Library & YouTube Learning Center"
        description="Upload private PDF/study files to Supabase Storage, organize categories, and curate official YouTube embeds linked to syllabus topics."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
        }
      />

      <PersistenceModeBanner isLiveSupabase={isLiveSupabase} />
      <CrudAlertBanner
        successMessage={successMsg}
        errorMessage={errorMsg}
        onDismiss={() => {
          setSuccessMsg(null);
          setErrorMsg(null);
        }}
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as typeof activeTab);
          setPage(1);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full justify-start sm:w-auto sm:flex-wrap">
            <TabsTrigger value="materials">
              Study Materials ({materialsQuery.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="categories">
              Categories ({categoriesQuery.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="youtube">
              YouTube Lectures ({videosQuery.data?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search content..."
                className="h-9 pl-8 text-xs"
              />
            </div>

            {activeTab !== 'categories' && (
              <select
                aria-label="Filter content status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            )}

            <Button
              size="sm"
              disabled={!isLiveSupabase}
              onClick={() => {
                if (activeTab === 'materials') openMaterialModal();
                if (activeTab === 'categories') setCategoryDialogOpen(true);
                if (activeTab === 'youtube') openVideoModal();
              }}
            >
              <Plus className="h-4 w-4" />
              Add {activeTab === 'youtube' ? 'Video' : activeTab === 'categories' ? 'Category' : 'Material'}
            </Button>
          </div>
        </div>

        {/* MATERIALS */}
        <TabsContent value="materials">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                Study Materials (Private Bucket + Signed Access)
              </CardTitle>
              <CardDescription>
                Files upload to private <code>study-materials</code> storage with 25 MB validation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Sign in with a live Supabase Admin account to upload and manage study materials.
                </p>
              ) : filteredMaterials.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No study materials found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slicePage(filteredMaterials).map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="blue">{row.material_type.replace('_', ' ')}</Badge>
                            <Badge variant="neutral">{row.file_type.toUpperCase()}</Badge>
                            <Badge variant="indigo">{row.visibility}</Badge>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>
                              {row.status}
                            </Badge>
                          </div>
                          <p className="font-semibold">{row.title}</p>
                          <p className="text-xs text-slate-500">
                            {row.language} · {row.storage_path ? 'Supabase Storage File' : 'External Resource'}
                            {row.file_size_bytes ? ` · ${(row.file_size_bytes / 1024).toFixed(0)} KB` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              toggleStatusMutation.mutate({
                                kind: 'material',
                                id: row.id,
                                nextStatus: row.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle publish material"
                          >
                            {row.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openMaterialModal(row)} aria-label="Edit material">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget({ kind: 'material', row })}
                            aria-label="Delete material"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredMaterials.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* CATEGORIES */}
        <TabsContent value="categories">
          <Card>
            <CardHeader>
              <CardTitle>Material Categories</CardTitle>
              <CardDescription>Organize study guides, formula sheets, and reference PDFs.</CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">Sign in to live Supabase Admin to manage categories.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(categoriesQuery.data ?? []).map((cat) => (
                    <div key={cat.id} className="rounded-lg border border-slate-200/80 p-3 dark:border-slate-800">
                      <p className="font-semibold">{cat.name}</p>
                      <p className="font-mono text-xs text-slate-400">{cat.slug}</p>
                      {cat.description && <p className="mt-1 text-xs text-slate-500">{cat.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* YOUTUBE */}
        <TabsContent value="youtube">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-4 w-4 text-indigo-600" />
                YouTube Learning Center Resources
              </CardTitle>
              <CardDescription>
                Validates official YouTube URLs and embeds via <code>youtube-nocookie.com</code> without rehosting.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLiveSupabase ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Sign in with a live Supabase Admin account to curate YouTube lectures.
                </p>
              ) : filteredVideos.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No YouTube lectures found.</p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slicePage(filteredVideos).map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200/80 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="indigo">Seq #{row.lecture_sequence}</Badge>
                            <Badge variant="neutral">{row.language}</Badge>
                            <Badge variant={row.status === 'published' ? 'emerald' : 'neutral'}>
                              {row.status}
                            </Badge>
                          </div>
                          <p className="font-semibold">{row.title}</p>
                          <p className="text-xs text-slate-500">
                            {row.channel_name ?? 'Channel'} · Video ID: <span className="font-mono">{row.youtube_video_id}</span>
                            {row.playlist_title ? ` · Playlist: ${row.playlist_title}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              toggleStatusMutation.mutate({
                                kind: 'video',
                                id: row.id,
                                nextStatus: row.status === 'published' ? 'draft' : 'published',
                              })
                            }
                            aria-label="Toggle publish video"
                          >
                            {row.status === 'published' ? (
                              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => openVideoModal(row)} aria-label="Edit video">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTarget({ kind: 'video', row })}
                            aria-label="Delete video"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={page}
                    totalItems={filteredVideos.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* MATERIAL MODAL */}
      <Dialog open={materialDialogOpen} onOpenChange={setMaterialDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingMaterial ? 'Edit Study Material' : 'Upload / Add Study Material'}</DialogTitle>
            <DialogDescription>
              Upload PDF/DOCX/MD/TXT (max 25 MB) to private Supabase Storage or link an official URL.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={materialForm.handleSubmit((v) => saveMaterialMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <Input {...materialForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                {...materialForm.register('description')}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Paper</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('paper_id')}>
                  {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Subject</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('subject_id')}>
                  <option value="">General</option>
                  {(subjectsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('category_id')}>
                  <option value="">None</option>
                  {(categoriesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Unit</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('unit_id')}>
                  <option value="">All Units</option>
                  {(unitsQuery.data ?? []).map((u) => <option key={u.id} value={u.id}>Unit {u.unit_number}: {u.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Topic</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('topic_id')}>
                  <option value="">All Topics</option>
                  {(topicsQuery.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Subtopic</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('subtopic_id')}>
                  <option value="">None</option>
                  {(subtopicsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Material Type</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('material_type')}>
                  <option value="pdf_notes">PDF Notes</option>
                  <option value="study_guide">Study Guide</option>
                  <option value="revision_notes">Revision Notes</option>
                  <option value="formula_sheet">Formula Sheet</option>
                  <option value="handwritten_notes">Handwritten Notes</option>
                  <option value="official_doc">Official Document</option>
                  <option value="current_affairs">Current Affairs</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Language</label>
                <Input {...materialForm.register('language')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Total Pages</label>
                <Input type="number" placeholder="Optional" {...materialForm.register('total_pages')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Upload File (PDF / DOCX / MD / TXT)</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
                <Upload className="h-4 w-4 text-indigo-600" />
                <span>{selectedFile ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)` : 'Choose file to upload to private storage...'}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.md,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (file) {
                      const check = validateMaterialFile(file);
                      if (!check.valid) {
                        setErrorMsg(check.error ?? 'Invalid file');
                        return;
                      }
                    }
                    setSelectedFile(file);
                  }}
                />
              </label>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">External URL (Optional)</label>
              <Input placeholder="https://..." {...materialForm.register('external_url')} />
            </div>
            <div className="grid grid-cols-3 gap-2 items-center">
              <div>
                <label className="mb-1 block text-xs font-medium">Visibility</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('visibility')}>
                  <option value="authenticated">Authenticated Students</option>
                  <option value="public">Public</option>
                  <option value="admin_only">Admin Only</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...materialForm.register('status')}>
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <label className="mt-4 flex items-center gap-2 text-xs">
                <input type="checkbox" {...materialForm.register('is_downloadable')} />
                Allow Download
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setMaterialDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMaterialMutation.isPending}>Save Material</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* CATEGORY MODAL */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Material Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={categoryForm.handleSubmit((v) => saveCategoryMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category Name</label>
              <Input {...categoryForm.register('name')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Slug</label>
              <Input placeholder="e.g. unit-summaries" {...categoryForm.register('slug')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <Input {...categoryForm.register('description')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCategoryDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveCategoryMutation.isPending}>Create Category</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* YOUTUBE MODAL */}
      <Dialog open={videoDialogOpen} onOpenChange={setVideoDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingVideo ? 'Edit YouTube Lecture' : 'Add YouTube Lecture'}</DialogTitle>
            <DialogDescription>Official YouTube video/playlist links only; video ID is extracted automatically.</DialogDescription>
          </DialogHeader>
          <form onSubmit={videoForm.handleSubmit((v) => saveVideoMutation.mutate(v))} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Lecture Title</label>
              <Input {...videoForm.register('title')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">YouTube URL</label>
              <Input placeholder="https://www.youtube.com/watch?v=..." {...videoForm.register('youtube_url')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Channel Name</label>
                <Input {...videoForm.register('channel_name')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Faculty Name</label>
                <Input {...videoForm.register('faculty_name')} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Playlist ID</label>
                <Input placeholder="Optional" {...videoForm.register('playlist_id')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Playlist Title</label>
                <Input placeholder="Optional" {...videoForm.register('playlist_title')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Sequence #</label>
                <Input type="number" {...videoForm.register('lecture_sequence')} />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Paper</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...videoForm.register('paper_id')}>
                  {(papersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Subject</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...videoForm.register('subject_id')}>
                  <option value="">General</option>
                  {(subjectsQuery.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Unit</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...videoForm.register('unit_id')}>
                  <option value="">All Units</option>
                  {(unitsQuery.data ?? []).map((u) => <option key={u.id} value={u.id}>Unit {u.unit_number}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900" {...videoForm.register('status')}>
                  <option value="draft">Draft</option>
                  <option value="review">Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setVideoDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveVideoMutation.isPending}>Save Lecture</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Confirm Permanent Delete"
        description={`Delete "${deleteTarget?.row.title ?? ''}" permanently?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
