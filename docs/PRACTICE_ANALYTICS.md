# NETPrep Practice Analytics & Rule-Based Recommendations (Phase 5)

Implemented in [src/lib/practiceAnalytics.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/lib/practiceAnalytics.ts) and surfaced in [StudentPracticeAnalyticsPage.tsx](file:///c:/Users/LALIT/Desktop/NETPrep/src/pages/student/StudentPracticeAnalyticsPage.tsx).

## 1. Score & Readiness Separation
Practice analytics are calculated **strictly** from `practice_session_answers` belonging exclusively to finalized sessions (`practice_sessions.status IN ('submitted', 'expired')`), enforced in [practiceSessionService.ts](file:///c:/Users/LALIT/Desktop/NETPrep/src/services/practiceSessionService.ts). Active, paused, or incomplete sessions are never counted toward cumulative accuracy. They remain isolated from:
- Syllabus Completion Percentages (Phase 3)
- Standalone PYQ Archive stats (Phase 4)
- Full-Length Mock Examination Readiness (Phase 6)

## 2. Classification Thresholds (No Arbitrary Weak-Topic Labeling)

| Classification | Criteria | Rationale |
| --- | --- | --- |
| `insufficient_data` | `attempted < 5` | Prevents flagging a topic as "Weak" due to 1–4 early mistakes or small sample noise. |
| `weak` | `attempted >= 5` AND `accuracyPct < 60%` | Consistent accuracy gap over a minimum statistically meaningful practice volume. |
| `moderate` | `attempted >= 5` AND `60% <= accuracyPct < 75%` | Developing proficiency; benefits from mixed revision. |
| `strong` | `attempted >= 5` AND `accuracyPct >= 75%` | Reliable accuracy across tested questions. |

- **Improvement Delta (`improvementDeltaPct`)**: Requires at least 4 chronological answers; compares accuracy of the most recent 50% of answers against the earlier 50%.
- **Repeated Mistakes (`repeatedMistakeQuestionIds`)**: Identifies specific `question_id` records answered incorrectly 2 or more times.

## 3. Transparent Rule-Based Recommendations (Non-AI)

Recommendations explicitly state their deterministic trigger (`ruleLabel` + `reason`) and never claim AI inference:
1. **`low_accuracy`**: Triggered when a topic meets `weak` criteria (`>= 5 attempts & < 60%`).
2. **`repeated_mistakes`**: Triggered when one or more questions have `>= 2` incorrect submissions.
3. **`not_practiced_recently`**: Triggered for published syllabus topics with `0` recorded practice attempts.
4. **`paper_imbalance`**: Triggered when Paper 1 vs Paper 2 attempt split exceeds a 35% gap once `>= 10` questions are attempted.
5. **`difficulty_progression`**: Triggered when accuracy on `easy`/`moderate` items exceeds 75% with fewer than 5 `difficult`/`advanced_jrf` attempts.
