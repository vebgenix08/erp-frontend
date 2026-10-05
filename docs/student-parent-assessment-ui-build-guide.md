# Student, Parent, and Teacher Assessment UI Build Guide

**Status:** Implementation specification  
**Product:** Vebgenix Educational ERP  
**Audience:** Product designers, frontend developers, backend developers, QA, and academic stakeholders  
**Scope:** Online, offline, and external assessments across school, PU, diploma, degree, and other educational programs

## 1. Purpose

This document converts the assessment-system plan into an implementation-ready UI specification. It preserves the original goal of one configurable assessment domain while correcting the data, security, workflow, and usability gaps that would make a literal implementation unsafe.

The UI must support three delivery modes without pretending they use the same workflow:

```text
Assessment
├── Online   → ERP conducts the test and records the attempt
├── Offline  → ERP schedules the assessment and records evaluated marks
└── External → ERP records/imports an externally conducted result
```

All modes feed the existing gradebook, moderation, result-locking, and publication workflow.

## 2. Product Principles

### 2.1 Visual thesis

A calm academic workspace with strong typography, restrained institutional branding, dense but readable information, and one clear action at a time.

### 2.2 Content plan

- Orient the user with the current academic context.
- Surface the next required action.
- Keep supporting details available without crowding the primary task.
- Show status, freshness, and consequences before irreversible actions.

### 2.3 Interaction thesis

- Use short layout transitions when switching assessment tabs or children.
- Preserve the student's place and answers during navigation and connectivity changes.
- Use visible save, synchronization, and submission states instead of decorative motion.

### 2.4 UI rules

- Use one accent color for primary actions and selected navigation.
- Avoid dashboard card mosaics. Prefer structured sections, lists, tables, and a single contextual side panel.
- A card is acceptable when the card itself is the selectable assessment or question.
- Do not use color as the only status signal.
- Do not display internal database IDs, Cognito aliases, class IDs, section IDs, or account principal IDs.
- Use institution terms configured for the tenant: class, semester, batch, course, subject, paper, and similar labels.
- Use the 12-hour time format already adopted by the application.
- The institution logo belongs in the sidebar/header. The signed-in member's image belongs at the top right.

## 3. Domain Boundaries the UI Must Respect

The UI must not treat one assessment record as the test, schedule, paper, attempt, and result. Use these boundaries:

```text
Assessment Definition
    Configuration, scoring, type, delivery, evaluation and publication policy

Assessment Run
    Scheduled occurrence for a class, section, batch or selected students

Question Version
    Immutable version of a reviewed question

Paper Blueprint
    Required distribution by topic, difficulty, marks and question type

Paper Snapshot
    Exact question and option order assigned to a student

Attempt
    Start, saved answers, timer state and submission state

Evaluation
    Automatic or teacher-entered scoring evidence

Gradebook Result
    Calculated marks, grade, moderation and lock state

Published Result
    Student/parent-safe read model released under publication policy
```

### 3.1 Non-negotiable constraints

- Published or attempted question versions are immutable.
- A generated paper is stored permanently; it is never regenerated when viewed later.
- The server controls test start, end, remaining time and submission eligibility.
- Answer saves and submission requests are idempotent and safe to retry.
- Student and parent APIs derive authorized students from the authenticated portal account.
- The browser never chooses an arbitrary `studentId` to gain access.
- Parent users never receive test-attempt routes, live answers, unreleased results or hidden answer keys.
- Online results enter the existing gradebook instead of creating a second result store.

## 4. Roles and Responsibilities

| Role                | Primary capabilities                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Tenant Admin        | Configure assessment types, grading schemes, publication defaults and feature availability             |
| Teacher             | Create permitted assessments, build/select questions, monitor attempts, evaluate and submit gradebooks |
| HOD/Academic Leader | Review, moderate, approve, return and lock results within assigned scope                               |
| Student             | View assigned assessments, attempt online tests and view released results                              |
| Parent/Guardian     | Select an authorized child and view schedules and published outcomes                                   |

Every teacher or leader action remains limited by campus, department, program, class, section, subject, and assignment scope.

## 5. Assessment Classification

The setup UI must configure, rather than hardcode, assessment labels. Each assessment definition stores four independent dimensions:

| Dimension  | Values                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------- |
| Purpose    | Practice, Formative, Summative                                                           |
| Delivery   | Online, Offline, External                                                                |
| Evaluation | Automatic, Teacher evaluated, Imported result                                            |
| Type       | Tenant-configured labels such as Quiz, Weekly Test, Internal, Practical or Semester Exam |

The combination must be validated. For example, an automatic assessment requires an online-compatible question set, while an imported result cannot expose a test-attempt screen.

## 6. Application Information Architecture

### 6.1 Teacher workspace

Use an **Assessments** navigation group inside the existing teacher workspace:

```text
Assessments
├── Overview
├── Assessments
├── Question Bank
├── Gradebook
└── Moderation (authorized leaders only)
```

Do not create duplicate items called Tests, Exams, Assessment Setup, Internal Assignment and Gradebook at the same navigation level.

### 6.2 Student portal

```text
Dashboard
Assessments
Timetable
Attendance
Results
Fees
Learning
Notices
Profile
```

The Assessments page owns quizzes, weekly tests, internals, practicals, semester examinations, and external examination schedules.

### 6.3 Parent portal

```text
Dashboard
Children
Assessments
Attendance
Results
Fees
Notices
Profile
```

When a parent has multiple linked students, show a persistent child selector in the header. Every page must visibly state the currently selected child.

## 7. Route Specification

### 7.1 Teacher routes

```text
/workspace/assessments
/workspace/assessments/new
/workspace/assessments/:assessmentId
/workspace/assessments/:assessmentId/edit
/workspace/assessments/:assessmentId/preview
/workspace/assessments/:assessmentId/monitor
/workspace/assessments/:assessmentId/evaluation
/workspace/question-bank
/workspace/question-bank/new
/workspace/question-bank/:questionId
/workspace/marks-register
/workspace/gradebook-moderation
```

### 7.2 Student routes

```text
/student/dashboard
/student/assessments
/student/assessments/:assignmentId
/student/assessments/:assignmentId/instructions
/student/attempts/:attemptId
/student/attempts/:attemptId/completed
/student/results/:resultId
/student/results/:resultId/review
/student/performance
```

### 7.3 Parent routes

```text
/parent/dashboard
/parent/children
/parent/assessments
/parent/assessments/:assignmentId
/parent/results
/parent/results/:resultId
/parent/progress
```

Use short opaque public route identifiers when identifiers are required. Never place raw MongoDB object IDs or long class/section IDs in the visible URL.

## 8. Shared Portal Layout

Create a shared `PortalLayout` for student and parent accounts.

### Desktop

- Dark institutional sidebar with logo and tenant name.
- Compact role label: `Student` or `Parent`.
- Top bar with current academic year, selected child for parent accounts, notifications, and member image.
- Main content uses a wide working surface with a maximum readable line length for text.
- Mobile navigation collapses into a bottom bar or drawer with no more than five primary destinations.

### Mobile

- Preserve test timer and connection status in a sticky top region.
- Use 44px minimum tap targets.
- Do not hide critical test navigation behind hover interactions.
- Prevent horizontal page scrolling; tables may use an explicit scroll container.

### Shared states

Every route must implement:

- loading skeleton appropriate to the final layout;
- empty state with a useful next action;
- recoverable error with retry;
- access-denied state;
- offline/pending-sync state where applicable;
- stale-data indicator when cached data is shown.

## 9. Teacher Assessment Overview

### Purpose

Show the teacher's current assessment work without duplicating the full assessment list.

### Content

- Assessments needing action: drafts, upcoming publication, evaluation pending and returned gradebooks.
- Current live tests with progress counts.
- Upcoming assessments for assigned teaching contexts.
- Recent result-publication activity.
- One primary action: **Create assessment**.

Avoid institution-wide vanity counts that the teacher cannot act on.

## 10. Assessment List

Use a table on desktop and structured rows on mobile.

### Required columns

- Assessment name
- Type
- Delivery
- Academic context
- Subject/course
- Schedule
- Status
- Assigned count
- Evaluation progress
- Result status
- Actions

### Filters

- Academic year
- Campus
- Program/class/semester
- Section/batch
- Subject/course
- Delivery mode
- Assessment type
- Status
- Date range

Persist column selection and filters per user. Provide server-side pagination for large datasets.

## 11. Create Assessment Wizard

Use a five-step guided flow with a persistent summary panel.

### Step 1 — Definition

- Name
- Tenant-configured assessment type
- Purpose
- Delivery
- Evaluation mode
- Description and instructions

Changing delivery or evaluation mode must update later steps without silently deleting entered data. Show an explicit warning when a change invalidates existing configuration.

### Step 2 — Academic context

- Campus
- Academic year
- Term/semester where configured
- Program/class
- Section/batch or selected students
- Subject/course/paper
- Responsible teacher

Only show contexts within the creator's assignment scope.

### Step 3 — Content or result components

For online assessments:

- Manual question selection or blueprint generation
- Question count and total marks
- Chapters/units/topics
- Difficulty distribution
- Question-type distribution

For offline/external assessments:

- Result components such as theory, practical, internal, external, viva or project
- Component maximums
- Calculation rule

### Step 4 — Schedule and behavior

- Start and end time
- Duration
- Attempts allowed
- Late-start policy
- Resume policy
- Shuffle questions/options
- Auto-submit
- Negative marking
- Pass marks
- Weightage

### Step 5 — Publication and preview

- Score release timing
- Answer-key release timing
- Explanation release timing
- Rank visibility
- Parent visibility
- Moderation requirement
- Full student and configuration summary

Actions:

- Save draft
- Preview
- Publish

Publishing requires an explicit confirmation summarizing assignment count, schedule and release policy.

## 12. Question Bank

### List behavior

- Search by question text and tags.
- Filter by subject, unit, topic, type, difficulty, status, author and usage.
- Show current version, status and last review date.
- Support bulk tagging, review submission and retirement.
- Never bulk-delete questions already used in a paper.

### Question states

```text
Draft → Under Review → Approved → Retired
```

Only approved versions may be included in official assessments. Draft questions may be used in private teacher preview only.

### Question editor

Release 1 supports:

- Single-select MCQ
- Question text
- Four or more options
- Correct option
- Explanation
- Positive marks
- Optional negative marks
- Subject, unit, topic and difficulty
- Tags

The editor must validate duplicate/empty options and require exactly one correct answer for single-select MCQ.

## 13. Random Test Builder

The builder operates on an explicit blueprint.

### Blueprint summary

- Total questions and marks
- Chapter/topic distribution
- Difficulty distribution
- Question-type distribution
- Reuse restrictions
- Same paper for all or distinct paper per student

Before generating, show whether enough approved questions exist for every rule. Do not silently relax a blueprint.

After generating:

- Show coverage comparison between requested and generated distribution.
- Allow regeneration only before publication.
- Store blueprint version and generation seed/audit metadata.
- Store the exact paper snapshot at assignment time.

## 14. Assessment Detail

Use a task-oriented header:

- Name, delivery, status and academic context
- Schedule
- Assigned count
- Result-publication status
- Primary next action based on state

Tabs:

- Overview
- Content
- Students
- Monitoring
- Evaluation
- Results
- Audit

Hide tabs that cannot apply to the delivery mode. Do not show an empty online-monitoring tab for an external examination.

## 15. Live Test Monitor

Show aggregate progress without exposing live answers.

### Summary

- Assigned
- Not started
- In progress
- Submitted
- Auto-submitted
- Needs attention

### Student table

- Student
- Start time
- Last synchronization
- Remaining/elapsed time
- Attempt state
- Submission time
- Evaluation state

Permitted actions must be audited. Extending time, reopening an attempt or invalidating an attempt requires a reason.

## 16. Student Assessments Page

Tabs:

- Upcoming
- Available now
- Completed
- Results

Filters use tenant-configured type labels. Delivery mode is shown as secondary context.

### Assessment row/card content

- Subject/course
- Assessment name and type
- Online/offline/external label
- Schedule
- Duration and marks where relevant
- Attempt/result status
- One contextual action

Examples of actions:

- View details
- Read instructions
- Start test
- Resume test
- View submission
- View result

Do not render a disabled **Start Test** button for offline or external assessments.

## 17. Test Instructions

Show before creating the attempt:

- Assessment and subject
- Question count and maximum marks
- Duration
- Attempt allowance
- Negative marking
- Start/end window
- Resume and connectivity policy
- Submission behavior
- Academic integrity instructions

The **Start test** action calls the server to create or resume an attempt. The timer starts from the server-confirmed timestamp, not the button's browser click time.

## 18. Student Test Attempt

### Desktop composition

- Sticky top bar: assessment name, synchronization status, remaining time and submit action.
- Main question workspace.
- Right-side question navigator that can collapse on smaller screens.
- Bottom navigation: Previous, Mark for review, Save and next.

### Mobile composition

- Sticky compact timer and synchronization bar.
- One question per screen.
- Question navigator opens as a full-height sheet.
- Submit remains available but visually secondary until review.

### Question navigator states

- Current
- Answered
- Unanswered
- Marked for review
- Answered and marked

Each state uses icon/text/shape in addition to color.

### Answer behavior

- Selecting an option updates local state immediately.
- Save is queued automatically.
- Moving between questions does not wait for the network.
- The UI shows whether the current answer is local, pending or synchronized.
- Refreshing or reopening restores the server-accepted answer plus pending local data when safe.

## 19. Autosave and Connectivity

Visible states:

```text
Saving
Saved
Offline — saved on this device
Reconnecting
Synchronizing
Synchronization failed — retry
```

Implementation requirements:

- Each answer save carries `attemptId`, `questionSnapshotId`, `answer`, `clientRevision`, `idempotencyKey` and client timestamp.
- The server returns accepted revision and server timestamp.
- Newer accepted revisions cannot be overwritten by delayed older requests.
- Pending writes survive a page refresh where browser storage is available.
- Never claim **Saved** until the server acknowledges the revision.

## 20. Timer and Submission

- Display server-derived remaining time.
- Reconcile periodically and after reconnecting.
- Warn at configured thresholds such as five minutes and one minute.
- At zero, lock editing locally and request auto-submission.
- If the auto-submit request is delayed, the server still evaluates the authoritative end time.

### Submit review

Show:

- Answered count
- Unanswered count
- Marked count
- Pending synchronization count

Do not allow final submission while answer writes are pending without clearly explaining the consequence and attempting synchronization.

Submission is idempotent. Repeated clicks or retries return the same submitted attempt.

## 21. Completion and Results

### Completion page

Always show:

- Submission reference
- Submission time
- Evaluation state
- Result-release policy
- Safe next action

Do not imply a score exists before evaluation or publication.

### Student result

When released, show:

- Marks and maximum
- Percentage
- Grade/pass state where configured
- Component breakdown
- Teacher comment when released
- Topic summary when permitted
- Publication timestamp

Rank is hidden by default and shown only when explicitly configured.

### Answer review

Render only when the answer-release policy permits it. The API must omit protected correct-answer and explanation fields before release; frontend hiding alone is insufficient.

## 22. Parent Assessment and Result Views

Parent pages are read-only.

### Child selector

- Show child name, current class/program and profile image.
- Persist selection locally per parent account.
- Verify every request against the parent's linked student IDs on the server.

### Assessments

- Upcoming schedule
- Delivery mode
- Instructions intended for guardians
- Completion state after the attempt closes
- Published result availability

Never show **Start test**, attempt navigation, saved answers, correct answers before release, or teacher-only comments.

### Results

- Published marks/grade
- Component breakdown
- Released teacher feedback
- Trend summaries based only on published results
- Clear date and academic context

## 23. Offline and External Assessment UI

### Offline

Student and parent views show schedule, venue/instructions and publication state. Teacher views move from scheduling to marks entry, moderation and publication.

### External

Student and parent views may show examination authority, schedule, paper/course, reference/hall-ticket information and result status. Teacher/admin views support result import and exception handling.

Neither mode displays an online attempt route.

## 24. Gradebook Integration

The existing gradebook remains authoritative for academic results.

```text
Online automatic evaluation
        └── creates gradebook entries with evaluation evidence

Offline teacher evaluation
        └── uses existing marks/rubric entry

External result import
        └── creates gradebook entries with import provenance

All paths
        └── moderation → approval → lock → publication
```

The UI must expose provenance: automatic evaluation, manual entry or imported result. Locked results are read-only unless an authorized reopening workflow records a reason and audit event.

## 25. API Contracts Required Before Connecting Real Data

### Portal identity

```graphql
portalMe: PortalContext!
```

The response should include account type, display name, tenant branding, academic year, authorized students and selected student context. Do not expose the internal Cognito alias as the user's email.

### Student

```graphql
myAssessmentAssignments(filter: PortalAssessmentFilter): PortalAssessmentPage!
myAssessmentAssignment(id: ID!): PortalAssessmentAssignment!
startMyAssessment(input: StartAssessmentInput!): StartAssessmentPayload!
saveMyAssessmentAnswer(input: SaveAssessmentAnswerInput!): SavedAnswer!
submitMyAssessment(input: SubmitAssessmentInput!): SubmittedAttempt!
myPublishedResults(filter: PortalResultFilter): PortalResultPage!
myPublishedResult(id: ID!): PortalPublishedResult!
```

### Parent

```graphql
myLinkedStudents: [PortalStudentSummary!]!
myChildAssessments(studentRef: ID!, filter: PortalAssessmentFilter): PortalAssessmentPage!
myChildPublishedResults(studentRef: ID!, filter: PortalResultFilter): PortalResultPage!
myChildPublishedResult(studentRef: ID!, id: ID!): PortalPublishedResult!
```

`studentRef` is a short portal-safe reference and is still checked against the authenticated parent's links.

### Teacher

```graphql
assessmentDefinitions
assessmentRuns
questionBankPage
saveQuestionDraft
submitQuestionForReview
approveQuestionVersion
generateAssessmentPapers
assessmentMonitor
evaluateAssessment
```

Exact schema names may follow existing repository conventions, but the security boundaries must remain.

## 26. Frontend File Structure

Build inside the current frontend repository:

```text
src/
├── app/layouts/
│   └── portal-layout.tsx
├── features/
│   ├── portal/
│   │   ├── api/portal.api.ts
│   │   ├── model/portal.types.ts
│   │   └── ui/
│   ├── assessments/
│   ├── question-bank/
│   ├── assessment-attempt/
│   ├── student-portal/
│   └── parent-portal/
└── pages/
    ├── student/
    └── parent/
```

Keep route pages thin. Business state belongs in feature modules, shared server communication belongs in API modules, and pure transformations belong in model/lib modules.

Replace the current shared placeholder page only after `PortalLayout` and `portalMe` are available.

## 27. State Management and Caching

- Cache read-only lists by tenant, role, academic context, filters and page.
- Do not cache active attempt timing as ordinary stale data.
- Invalidate assessment lists after publication or assignment changes.
- Invalidate results after publication, moderation or reopening.
- Keep active attempt answer state isolated from ordinary dashboard caches.
- Never place correct answers, unpublished results or permanent credentials in browser storage.

## 28. Accessibility

Minimum requirements:

- Keyboard access for all actions and question navigation.
- Visible focus states.
- Labels for every input.
- Semantic headings and landmarks.
- Announce timer warnings without repeatedly interrupting screen-reader users.
- Announce save/offline/submission states through a polite live region.
- Do not rely on color for answered/review/current states.
- Support 200% zoom without losing test actions.
- Provide text alternatives for question images.
- Respect reduced-motion preferences.

## 29. Performance Requirements

- Lazy-load teacher, student and parent route groups.
- Load assessment lists with server pagination.
- Load one attempt payload and avoid refetching the entire paper after every answer.
- Prefetch the next question's permitted media.
- Compress question media and use signed, scoped access.
- Keep the attempt shell interactive during answer synchronization.
- Avoid duplicate API calls caused by layout and page components requesting the same context independently.

## 30. Audit and Security UX

Audit events include:

- assessment created, edited, published, cancelled or reopened;
- question reviewed, approved or retired;
- papers generated;
- attempt started, resumed, auto-submitted or manually submitted;
- time extended or attempt reopened;
- marks imported or recalculated;
- result moderated, returned, locked, reopened or published;
- answer-release policy changed.

UI audit views must show actor, time, action and reason without exposing credentials or secret answer data.

## 31. Build Phases

### Phase 0 — Contract and portal safety

- `portalMe`
- Student/parent self-scoped authorization
- Portal layout and navigation
- Tenant branding and member image
- Assessment domain extensions and state machines

### Phase 1 — Question bank

- Single-select MCQ
- Immutable versions
- Review/approval
- Search and filters
- Subject/unit/topic taxonomy

### Phase 2 — Teacher online-test creation

- Assessment wizard
- Blueprint builder
- Paper generation
- Preview and publication
- Assignment roster

### Phase 3 — Student attempt

- Assessment list and instructions
- Server-started attempt
- Timer
- Autosave/offline queue
- Navigator and review
- Idempotent submission/auto-submit

### Phase 4 — Evaluation and publication

- Automatic scoring
- Gradebook integration
- Teacher review
- Leader moderation and lock
- Student published result
- Parent published result

### Phase 5 — Offline/external workflows

- Schedule-only student view
- Existing marks/rubric entry
- Result import
- Publication and academic history

### Phase 6 — Degree extensions

- Credits and grade points
- SGPA/CGPA
- Backlogs and supplementary attempts
- Revaluation
- Exam application and hall ticket

Do not start Phase 6 before the online-attempt and result-publication path is reliable.

## 32. Testing Strategy

### Unit tests

- Status-to-action mapping
- Timer calculation and reconciliation
- Answer revision conflict handling
- Blueprint validation
- Publication-policy field visibility
- Grade and component calculations

### Integration tests

- Create → publish → assign
- Start → save → reconnect → resume → submit
- Duplicate submission
- Auto-submit after disconnect
- Automatic score → gradebook → moderation → publication
- Parent linked-child authorization
- Unreleased answer-key/result rejection

### UI end-to-end tests

- Teacher creates and publishes a ten-question MCQ test.
- Student completes it with a simulated connectivity interruption.
- Teacher sees submitted status and evaluates/reviews results.
- Leader locks and publishes the result.
- Student sees the released result.
- Correct answers remain hidden until policy permits them.
- Parent sees the published result but cannot open an attempt URL.
- A parent cannot access an unlinked student's data by changing a route or request variable.

Test with created and deleted development data. Do not claim completion from component rendering alone.

## 33. Release 1 Acceptance Criteria

Release 1 is complete only when:

- an authorized teacher can create and publish an online single-select MCQ assessment;
- a valid blueprint cannot generate an academically invalid paper silently;
- every assigned student receives a permanent paper snapshot;
- a student can start, save, reconnect, resume and submit;
- timer and submission rules remain correct after refresh or device-clock changes;
- duplicate save/submission requests do not corrupt data;
- automatic evaluation produces the expected gradebook result;
- moderation and locking use the existing gradebook workflow;
- result and answer visibility obey separate release policies;
- a parent sees only linked students and published information;
- all routes enforce role and scope authorization on the server;
- accessibility and mobile attempt flows pass QA;
- production builds contain no development diagnostics or secret answer data.

## 34. Existing Repository Integration

Reuse these existing areas:

- `src/features/assessments` for assessment-definition UI and types.
- `src/features/teacher-marks` for gradebook entry and moderation.
- `src/features/session` for portal role routing and session state.
- `src/features/tenant-settings/model/use-institution-branding.ts` for institution branding.
- `src/features/session/model/use-member-profile-photo.ts` for member images.
- `src/app/routes.tsx` for lazy-loaded role routes.
- Backend `apps/academics-service/src/modules/assessments` for assessment and gradebook logic.
- Backend `apps/identity-service/src/modules/student-access` for student/parent account links.

The existing `PortalStarterPage` is temporary. It must not become the parent component for the production portal.

## 35. Final Delivery Rule

Build one complete vertical path before expanding the catalog:

```text
Approved MCQ question
→ Published weekly/random test
→ Student paper snapshot
→ Autosaved attempt
→ Idempotent submission
→ Automatic evaluation
→ Existing gradebook moderation
→ Published student result
→ Read-only parent result
```

Once this path is secure and tested, offline, external, practical, project, semester and degree workflows can reuse the same assessment and publication foundation.
