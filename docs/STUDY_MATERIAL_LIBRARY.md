# NETPrep Study Material Library

## 1. Storage & Metadata Architecture
- **Metadata Table**: `public.study_materials` linked to `material_categories`, `exam_cycles`, `exam_subjects`, `papers`, `syllabus_units`, `syllabus_topics`, and `syllabus_subtopics`.
- **Binary File Storage**: Private Supabase Storage bucket `study-materials` (`public = false`, 25 MB limit, allowed MIME types: `application/pdf`, `text/plain`, `text/markdown`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`).
- **Signed Access**: Students never receive permanent public URLs for uploaded private files; `createSignedMaterialUrl(storagePath, 300)` issues short-lived signed URLs via Supabase Storage.

## 2. Student Reading Progress & Bookmarks
- `material_reading_progress`: tracks `last_opened_page`, `total_pages`, `progress_pct`, `is_completed`, and `last_accessed_at` per `(user_id, material_id)`.
- `material_bookmarks`: tracks student bookmarks per `(user_id, material_id)`.
- Responsive in-app PDF viewer (`StudentResourcesPage.tsx`) supports page stepping, zoom (`75%`–`150%`), reading resumption, and gated downloads (`is_downloadable`).
