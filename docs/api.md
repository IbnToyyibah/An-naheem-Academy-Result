# API Endpoint Documentation

Base URL: `https://an-naheem-academy-result-backend.onrender.com`

Private endpoints require Authorization: Bearer <token>.

## Authentication

| Method | Endpoint | Role | Description |
| --- | --- | --- | --- |
| POST | `/auth/admin/login` | Public | Admin login with email and password |
| POST | `/auth/parent/login` | Public | Parent login with admission number and default password `0823` |
| GET | `/auth/me` | Admin/Parent | Return the authenticated user |
| PATCH | `/auth/parent/password` | Parent | Returns an error because parent passwords use the fixed default `0823` |

## Admin

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/dashboard` | Dashboard statistics and recent activities |
| POST | `/admin/results/check` | Check any student's result by session and term using the admin-only access code; requires an admin bearer token |
| GET | `/students` | List/search students |
| POST | `/students` | Create student with optional Cloudinary passport upload |
| POST | `/students/upload-csv` | Import students from a CSV multipart file (`csvFile`); optional `classId` is the fallback class for rows without a class |
| GET | `/students/:id` | Get one student |
| PUT | `/students/:id` | Update student and optionally replace Cloudinary passport |
| DELETE | `/students/:id` | Delete student |
| DELETE | `/students/:id/passport` | Delete student passport |
| GET/POST | `/classes` | List or create classes |
| PUT/DELETE | `/classes/:id` | Update or delete a class |
| GET/POST | `/subjects` | List or create subjects; POST accepts `class_levels` (`junior`, `senior`, or both) |
| PUT/DELETE | `/subjects/:id` | Update or delete a subject |
| GET/POST | `/sessions` | List or create academic sessions |
| PUT/DELETE | `/sessions/:id` | Update or delete session |
| GET/POST | `/terms` | List or create terms |
| PUT/DELETE | `/terms/:id` | Update or delete term |
| POST | `/results/bulk` | Save all subject results for a student |
| PUT | `/results/student/:studentId` | Update all subject results for a student |
| GET | `/results/student/:studentId` | Get a student's results by session and term |
| GET | `/results/csv-template` | Download CSV result template (blank or pre-filled with students) |
| POST | `/results/upload-csv` | Bulk upload results via CSV for multiple individual students |

## Public student passport upload

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/public/classes` | List available classes for student BIODATA registration; no login required |
| POST | `/public/student-passport` | Submit student BIODATA (`fullName`, `classId`, `gender`, `admissionNumber`) and JPG/PNG passport (`passport`); registers a student when the ID is new, no login required |

Admission numbers use `ANA/JSS1/001` through `ANA/SS3/001` format without a trailing letter. Before deploying this format, stop the backend and run `npm run migrate:admission-numbers --workspace backend` to review the class counts, then rerun with `-- --apply` to renumber students sequentially from `001` in each class.

Subjects are assigned to `junior`, `senior`, or both class levels. JSS subjects remain junior-only except English Language, Mathematics, and Agricultural Science, which are shared. SS subjects include English Language, Mathematics, Biology, Chemistry, Physics, Further Mathematics, Agricultural Science, Commerce, Accounting, Economics, Financial Accounting, Marketing, Literature in English, Government, and Yoruba.

Student CSV files must contain `first_name` and `last_name`, or `student_name`. Optional columns include `admission_number`, `class`, `gender`, `date_of_birth` (`YYYY-MM-DD`), `parent_name`, `parent_phone`, and `parent_email`. Missing admission numbers are generated. Student imports do not include scores; upload results separately using those admission numbers so each result is matched to its student.

## Parent

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/parent/profile` | Student and parent profile |
| GET | `/parent/lookups` | Academic sessions, terms, and subjects |
| GET | `/parent/payment-status?sessionId=...&termId=...` | Payment, access-code, fee, and availability status for the authenticated parent's student |
| POST | `/parent/resend-code` | Resend an active code to the registered contact |
| GET | `/parent/results?sessionId=...&termId=...` | Result table and academic summary; requires `X-Access-Code` for first access or a valid `X-Result-Token` returned after code validation |

## Result checking payments and public access

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/payments/options` | Public sessions, terms, fees, availability, and the Moniepoint receiving-account details |
| POST | `/payments/lookup` | Check Student ID and academic period, and return the fee and existing payment status |
| POST | `/payments/initialize` | Create or resume the unique pending direct bank-transfer instruction; returns a payment status token |
| GET | `/payments/:id/status` | Check payment status using the `X-Payment-Token` header; student confirmation never marks a payment paid |
| POST | `/payments/webhook` | Placeholder only; returns 503 until Moniepoint provides an official webhook contract and authentication method |
| GET | `/payments/receipt/:reference?admissionNumber=...` | Retrieve a verified receipt using the matching Student ID |
| POST | `/results/verify-token` | Verify and consume a one-time result token; only its SHA-256 hash is stored |
| GET | `/results/:studentId` | Retrieve the authorized result using the short-lived `X-Result-Token` returned by token verification |
| POST | `/result-access/verify` | Validate an active student or admin-generated shared class code for the selected student, class, session, and term |

Transfers go directly to the configured Moniepoint business account. Payment records snapshot the student, academic period, receiving account, amount, and unique payment reference. Duplicate pending/successful entitlements and duplicate bank transaction references are blocked by database constraints. Access tokens are generated only after reconciliation and the raw one-time result token is never stored in MongoDB.

The public Moniepoint business-account information confirms that Moniepoint offers business accounts, but this project has not established official incoming NIP notification API access, event fields, or webhook authentication for this specific account. Therefore automatic verification is deliberately disabled. The webhook endpoint accepts no transaction payload and cannot mark a payment paid. Configure the receiving account with `MONIEPOINT_BANK_NAME`, `MONIEPOINT_ACCOUNT_NAME`, and `MONIEPOINT_ACCOUNT_NUMBER`; the student page displays these details. If the official contract is obtained from Moniepoint, implement and validate it in `backend/src/utils/moniepoint.js` before enabling automatic processing.

## Admin payment management

All endpoints below require an admin bearer token.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/payments/overview` | Fee settings, Moniepoint account details, availability, and payment/code/usage counts |
| PUT | `/admin/payments/settings` | Configure the default fee and default code-use limit |
| PUT | `/admin/payments/availability` | Publish/restrict results and optionally set a per-session/term fee |
| GET | `/admin/payments/records` | Search/filter payment records and monitor status |
| POST | `/admin/payments/records/:id/verify` | Admin fallback reconciliation; requires the exact amount, bank transaction reference, and confirmation it is credited in the Moniepoint statement |
| POST | `/admin/payments/records/:id/fail` | Mark a pending transfer failed with an administrative reason |
| POST | `/admin/payments/records/:id/reverse` | Mark a confirmed bank reversal and revoke linked access |
| POST | `/admin/payments/records/:id/access-token` | Reissue a one-time hashed result token for support recovery; the raw token is returned once |
| GET | `/admin/payments/class-codes?sessionId=...&termId=...` | View status and usage for class access codes in one academic period |
| POST | `/admin/payments/class-codes/generate` | Activate the six fixed class codes for one session and term; returns the code values while only hashes are stored |
| POST | `/admin/payments/class-codes/:id/revoke` | Revoke one class access code |
| GET | `/admin/payments/codes` | Search access codes and linked payment/student details |
| POST | `/admin/payments/codes/generate` | Issue/rotate a code only for a verified payment |
| POST | `/admin/payments/codes/:id/resend` | Resend an active code using configured email/SMS delivery |
| POST | `/admin/payments/codes/:id/revoke` | Revoke an active access code |
| GET | `/admin/payments/usage-history` | Search access-code success and denial events |

Active student and class access codes grant result access without a separate payment-verification check. Student codes must still match the student, session, and term, and remain active and within their usage limit. Class codes must still match the student's class, session, and term, and remain active. Results must be published for the selected academic period. The fixed class codes are:

| Class | Code |
| --- | --- |
| JSS 1 | `ANA-2017-JSS1` |
| JSS 2 | `ANA-2020-JSS2` |
| JSS 3 | `ANA-BECE-JSS3` |
| SS 1 | `ANA-2SSS-SS1` |
| SS 2 | `ANA-MOCK-SS2` |
| SS 3 | `ANA-WAEC-2027` |

Because these codes are shared and fixed, anyone who has one and a student's admission number can view that student's result. Changing a code requires updating `CLASS_ACCESS_CODES` in `backend/src/utils/accessCode.js` and deploying the backend.

Configure `CLIENT_URL` with the exact allowed frontend origin(s), `JWT_SECRET` with a unique random value of at least 32 characters, and the three `MONIEPOINT_*` receiving-account variables on the backend. Optional access-code delivery uses `RESEND_API_KEY` / `EMAIL_WEBHOOK_URL` and `TERMII_API_KEY` / `SMS_WEBHOOK_URL`. The supplied account details are public payment instructions, not API credentials.

Set `ADMIN_RESULT_ACCESS_CODE` in the backend environment to enable the admin-only result check. The endpoint requires both this code and an authenticated admin account, and it does not accept or expose the code through public result-access endpoints. Keep the configured value private and out of source control.

`POST /admin/results/check` accepts `accessCode`, `studentId`, `sessionId`, and `termId` in its JSON body and returns the selected student's result sheet. For local development, set `ADMIN_RESULT_ACCESS_CODE` in `backend/.env`; set the same variable in the backend deployment environment to enable it there.

## Result Payload

```json
{
  "studentId": 1,
  "sessionId": 1,
  "termId": 1,
  "attendance": 91,
  "principalRemark": "A focused learner.",
  "scores": [
    { "subjectId": 1, "firstCa": 18, "secondCa": 17, "exam": 52 }
  ]
}
```

The API validates CA and exam limits, then calculates `total`, `grade`, and `remark`.
