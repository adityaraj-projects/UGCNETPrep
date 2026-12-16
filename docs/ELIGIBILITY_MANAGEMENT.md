# NETPrep Eligibility Management

## 1. Supported Eligibility Categories (`eligibility_criteria`)
- `education` (Examination eligibility)
- `masters_degree` (Master's degree requirements)
- `minimum_percentage` (Minimum percentage requirements)
- `category_relaxation` (Category-related relaxation)
- `final_year_pursuing` (Final-year / pursuing candidate provisions)
- `jrf_age` (JRF-specific age eligibility)
- `age_relaxation` (Applicable age relaxation)
- `reservation` (Reservation provisions)
- `assistant_professor` (Assistant Professor eligibility)
- `phd_admission` (PhD admission provisions)

## 2. Verification & Governance
Admin manages eligibility provisions in `src/components/admin/AdminEligibilityPanel.tsx` using `eligibilityCriteriaSchema` (`src/lib/validation.ts`). Published rules appear automatically on `/exam-info` and `/student/exam-info`, clearly displaying verification badges and official NTA/UGC source attribution.
