# Internship Monitoring & Evaluation System — Technical Specification (`SPEC.md`)

> **Platform Scope:** Single college coordinating internships across multiple partner companies (MERN stack), built for **MongoDB Atlas** and **Render** deployment.

---

## 1. Architecture & Stack

- **Frontend (`frontend/`):** React (Vite) + Tailwind CSS + React Router + Recharts + Lucide Icons
- **Backend (`backend/`):** Node.js + Express + Mongoose (MongoDB Atlas)
- **Authentication:** JWT access tokens + HTTP-only refresh token cookies (with `secure: true`, `sameSite: "none"` in production; `lax` in local dev) + `bcrypt` password hashing + Role-Based Access Control (RBAC)
- **File Storage:** Cloudinary (no local disk writes; Render filesystem is ephemeral)
- **Notifications:** In-app `notifications` collection + optional SMTP/Nodemailer email hooks
- **Validation & Security:** Zod request validation, Helmet, CORS restricted to `FRONTEND_URL`, `express-rate-limit`, centralized error handler, and ownership checks on every route.

---

## 2. User Roles

| Role | Code | Responsibilities |
| :--- | :--- | :--- |
| **Admin / Coordinator** | `admin` | Full system access: users, companies, internship approvals, mentor/faculty allocation, rubrics, grading scale, certificates, analytics, audit logs |
| **Mentor / Supervisor** | `mentor` | Company-side: assigns/reviews tasks, approves attendance/leave & weekly reports, submits mid-term/final evaluations, gives feedback |
| **Faculty Guide** | `faculty` | College-side: academic oversight of assigned enrollments, views progress/attendance/evaluations, adds faculty remarks & evaluations |
| **Intern** | `intern` | Applies to internships, completes onboarding checklist, checks in/out, requests leave, submits tasks & weekly reports, submits self-assessment & anonymous/named feedback, downloads certificate |
| **HR / Company Rep** | `hr` | Manages company profile, internship postings, reviews applications, uploads offer letters & onboarding verification |

---

## 3. Modules (A–L)

- **A. Authentication & User Management:** Register, login, refresh token, logout, forgot/reset password, profile management, admin role/status management, audit logs.
- **B. Internship & Enrollment Management:** Companies, internship postings, applications, approval workflow, intern–mentor–faculty allocation, start/end dates.
- **C. Onboarding:** Offer letter URL (Cloudinary), document verification flag, configurable orientation checklist per enrollment.
- **D. Attendance Tracking:** Daily check-in/out, automatic late/absent flagging, leave requests with mentor/admin approval, monthly attendance summaries & percentage calculation.
- **E. Task & Project Management:** Mentors create tasks (`todo`, `in_progress`, `submitted`, `reviewed`) with priority & deadline; interns submit files/links/notes; mentors rate and comment.
- **F. Daily / Weekly Progress Reports:** Interns log week number, activities, hours, learnings, blockers; mentors approve or request revision.
- **G. Evaluation Module:** Configurable rubrics with weighted criteria, periodic evaluations (`monthly`, `mid_term`, `final`, `self_assessment`), auto-calculated weighted total score & grade from Admin grading scale.
- **H. Feedback Module:**
  - `mentor_to_intern` (task/periodic)
  - `intern_to_mentor` / `intern_to_company` (with `isAnonymous: true` stripping `fromUserId` completely)
  - `faculty_remark`
  - `program_feedback`
  - 360° aggregated enrollment view, threaded replies, and intern acknowledgment.
- **I. Analytics & Reporting:** Performance trends, attendance & task completion rates, mentor workload & rating comparison, department/company summaries, CSV/JSON/printable report exports.
- **J. Certificates & Completion:** Eligibility check against configurable minimum attendance % and final score, unique `certId` & verification code, public verification endpoint `GET /api/certificates/verify/:certId`, generated/stored PDF URL.
- **K. Notifications:** In-app notifications for task deadlines, evaluation dues, feedback received, leave/report approvals, and onboarding updates.
- **L. Admin Settings:** Default rubric templates, grading scale (`A+` to `F`), academic terms, eligibility thresholds, and email templates.

---

## 4. MongoDB Collections & Indexes

| Collection | Key Fields & Indexes |
| :--- | :--- |
| `users` | `name`, `email` (**unique**), `passwordHash`, `role`, `department`, `phone`, `companyId`, `isActive`, `refreshTokenHash` |
| `companies` | `name`, `contact`, `address`, `industry`, `website`, `isVerified` |
| `internships` | `companyId`, `createdBy`, `title`, `description`, `startDate`, `endDate`, `status`, `capacity` |
| `applications` | `internshipId`, `internId`, `resumeUrl`, `coverNote`, `status`, `reviewedBy` (unique index `{ internshipId, internId }`) |
| `enrollments` | `internId`, `internshipId`, `companyId`, `mentorId`, `facultyId`, `status`, `startDate`, `endDate`, `onboarding` (indexes: `internId`, `mentorId`, `facultyId`) |
| `attendance` | `enrollmentId`, `internId`, `date`, `checkIn`, `checkOut`, `status`, `leaveReason`, `leaveStatus` (indexes: `enrollmentId`, unique `{ internId, date }`) |
| `tasks` | `enrollmentId`, `assignedBy`, `title`, `description`, `dueDate`, `priority`, `status`, `attachments` (indexes: `enrollmentId`, `{ status, dueDate }`) |
| `submissions` | `taskId`, `enrollmentId`, `internId`, `fileUrls`, `links`, `notes`, `submittedAt`, `mentorRating`, `mentorComment` (indexes: `enrollmentId`, `taskId`) |
| `progressReports` | `enrollmentId`, `internId`, `weekNo`, `activities`, `hours`, `learnings`, `blockers`, `status`, `mentorRemark` (indexes: `enrollmentId`, unique `{ enrollmentId, weekNo }`) |
| `rubrics` | `name`, `description`, `academicTerm`, `isDefault`, `criteria: [{ name, weight, maxScore }]` |
| `evaluations` | `enrollmentId`, `evaluatorId`, `evaluatorRole`, `type`, `rubricId`, `scores`, `totalScore`, `grade`, `remarks`, `status` (index: `enrollmentId`) |
| `feedback` | `fromUserId` (`null` when `isAnonymous: true`), `toUserId`, `enrollmentId`, `type`, `rating`, `comment`, `isAnonymous`, `acknowledgedByIntern`, `replies` (index: `enrollmentId`) |
| `certificates` | `enrollmentId`, `internId`, `certId` (**unique**), `attendancePercent`, `finalScore`, `grade`, `issuedAt`, `pdfUrl` (index: `enrollmentId`) |
| `notifications` | `userId`, `title`, `message`, `type`, `link`, `isRead`, `createdAt` (index: `{ userId, isRead, createdAt }`) |
| `auditLogs` | `userId`, `action`, `entity`, `entityId`, `metadata`, `timestamp` (index: `{ entity, timestamp }`) |
| `settings` | `key` (**unique**), `gradingScale`, `minAttendancePercent`, `minPassingScore`, `activeAcademicTerm`, `emailTemplates` |

---

## 5. REST API Structure

- `GET  /health` — Render health check (`200 { status: "ok" }`)
- `/api/auth` — `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PATCH /profile`
- `/api/users` — `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`
- `/api/companies` — `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id`
- `/api/internships` — `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/apply`, `GET /:id/applications`, `PATCH /applications/:appId/review`
- `/api/enrollments` — `GET /`, `GET /:id`, `POST /`, `PATCH /:id/assign`, `PATCH /:id/onboarding`, `PATCH /:id/status`
- `/api/attendance` — `POST /check-in`, `POST /check-out`, `POST /leave`, `PATCH /:id/leave-review`, `GET /`, `GET /summary/:enrollmentId`
- `/api/tasks` — `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /:id/submit`, `PATCH /submissions/:subId/review`
- `/api/reports` — `GET /`, `POST /`, `PATCH /:id`, `PATCH /:id/review`
- `/api/rubrics` — `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id`
- `/api/evaluations` — `GET /`, `POST /`, `PATCH /:id`, `PATCH /:id/finalize`
- `/api/feedback` — `GET /`, `GET /360/:enrollmentId`, `POST /`, `POST /:id/reply`, `PATCH /:id/acknowledge`
- `/api/analytics` — `GET /overview`, `GET /performance/:enrollmentId`, `GET /mentors`, `GET /departments`, `GET /export`
- `/api/certificates` — `GET /eligibility/:enrollmentId`, `POST /generate/:enrollmentId`, `GET /`, `GET /verify/:certId`
- `/api/notifications` — `GET /`, `PATCH /:id/read`, `PATCH /read-all`
- `/api/settings` — `GET /`, `PUT /`, `GET /audit-logs`
- `/api/uploads` — `POST /signature` (Cloudinary signed upload params)

---

## 6. Render & MongoDB Atlas Deployment Contract

1. **Backend (`backend/`):**
   - Binds to `process.env.PORT || 5000` on `0.0.0.0`.
   - Connects via `process.env.MONGODB_URI`.
   - Exposes `GET /health` returning `{ status: "ok" }`.
   - Restricts CORS to `process.env.FRONTEND_URL` with `credentials: true`.
   - Zero local disk writes for user uploads (Cloudinary integration).
2. **Frontend (`frontend/`):**
   - Reads `import.meta.env.VITE_API_URL` for all API requests (`withCredentials: true`).
   - Uses `render.yaml` static site rewrite `/* -> /index.html` for React Router.
3. **Atlas Setup:**
   - Dedicated DB user with `readWrite` on `internship_db`.
   - Network access configured for Render (`0.0.0.0/0` or Render outbound IPs).
