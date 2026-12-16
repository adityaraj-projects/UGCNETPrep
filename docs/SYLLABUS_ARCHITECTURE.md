# NETPrep Syllabus Architecture

## 1. Hierarchy
```text
Examination Cycle (exam_cycles)
  └── Subject (exam_subjects)
       ├── Paper 1 (papers: paper_number = 1)
       │    └── Unit (syllabus_units)
       │         └── Topic (syllabus_topics)
       │              └── Subtopic (syllabus_subtopics)
       └── Paper 2 (papers: paper_number = 2, configurable per student)
            └── Unit → Topic → Subtopic
```

## 2. Admin Capabilities (`AdminSyllabusManagementPage.tsx`)
- Full CRUD across Subjects, Papers, Units, Topics, and Subtopics.
- Up/Down order controls (`swapSyllabusOrder` updating `sort_order`).
- One-click Publish / Unpublish toggles on Units, Topics, and Subtopics.
- Search and status filtering (`draft`, `review`, `published`, `archived`).
- JSON Export (`exportPaperSyllabusJson`) and duplicate-safe JSON Import (`importPaperSyllabusJson` validated with `syllabusImportSchema`, skipping matching unit numbers or normalized titles).

## 3. Configurable Paper 2 Subject
Students choose their Paper 2 subject from published `exam_subjects` (`paper_number = 2`). Selection updates `profiles.paper2_subject_id` and `profiles.paper2_subject_name` without touching or deleting `student_topic_progress` or `student_subtopic_progress`.
