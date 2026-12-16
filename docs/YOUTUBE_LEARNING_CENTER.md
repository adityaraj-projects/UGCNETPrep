# NETPrep YouTube Learning Center

## 1. Official Embed & Compliance Design
- Videos are never downloaded, rehosted, or copied.
- `parseYouTubeUrl()` (`src/lib/youtube.ts`) accepts only `youtube.com`, `m.youtube.com`, `youtu.be`, and `youtube-nocookie.com`, extracting validated 11-character video IDs and playlist IDs.
- Student playback uses `https://www.youtube-nocookie.com/embed/{videoId}` inside `StudentResourcesPage.tsx`.

## 2. Video Learning Progress (`video_learning_progress`)
- Tracks `opened_count`, `last_watched_at`, `is_completed`, and `completed_at` per `(user_id, video_id)`.
- NETPrep never fabricates watch duration or percentage watched; students explicitly mark lectures completed when finished.
- Recommended Next Lectures surface incomplete videos ordered by `lecture_sequence`.
