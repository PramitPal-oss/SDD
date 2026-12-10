/**
 * The API description served at /api/docs (Swagger UI) and /api/docs.json.
 * Every endpoint of .ai-context/api-contracts.md is listed here with its request, responses and errors.
 */
type Json = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const arrayOf = (schema: Json) => ({ type: 'array', items: schema });
const str = (extra: Json = {}) => ({ type: 'string', ...extra });
const int = (extra: Json = {}) => ({ type: 'integer', ...extra });
const bool = () => ({ type: 'boolean' });
const obj = (properties: Record<string, Json>, required: string[] = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) });
const page = (item: Json) => obj({ items: arrayOf(item), total: int() }, ['items', 'total']);
const body = (schema: Json) => ({ required: true, content: { 'application/json': { schema } } });
const json = (schema: Json) => ({ 'application/json': { schema } });
const date = (example = '2027-01-31') => str({ format: 'date', example });

const R = {
  ok: (schema?: Json, description = 'OK') => ({ description, ...(schema ? { content: json(schema) } : {}) }),
  err: (description: string) => ({ description, content: json(ref('Error')) }),
  invalid: { description: 'The request is not valid', content: json(ref('ValidationError')) }
};
const e401 = R.err('Not signed in (UNAUTHENTICATED)');
const e403 = R.err('Not allowed (FORBIDDEN)');
const e404 = R.err('Not found, or not visible to the caller');

const idParam = (name: string, example: string, description: string) => ({ name, in: 'path', required: true, description, schema: str({ example }) });
const query = (name: string, schema: Json, description: string) => ({ name, in: 'query', required: false, description, schema });
const paging = [query('limit', int({ minimum: 1, maximum: 100, default: 20 }), 'Page size'), query('offset', int({ minimum: 0, default: 0 }), 'How many to skip')];

interface OpSpec {
  tag: string; summary: string; description?: string; params?: Json[]; request?: Json; multipart?: Json;
  responses: Record<string, Json>; public?: boolean;
}
const op = (o: OpSpec): Json => ({
  tags: [o.tag], summary: o.summary, ...(o.description ? { description: o.description } : {}),
  ...(o.params?.length ? { parameters: o.params } : {}),
  ...(o.request ? { requestBody: o.request } : {}),
  ...(o.multipart ? { requestBody: { required: true, content: { 'multipart/form-data': { schema: o.multipart } } } } : {}),
  ...(o.public ? {} : { security: [{ cookieAuth: [] }] }),
  responses: { ...o.responses, ...(o.public ? {} : { '401': e401 }) }
});

const appId = idParam('id', 'APP-000001', 'Application number');
const postingId = idParam('id', 'JOB-000001', 'Job posting number');

const schemas: Record<string, Json> = {
  Error: obj({ code: str({ example: 'POSTING_NOT_FOUND' }), message: str() }, ['code', 'message']),
  ValidationError: obj({ code: str({ example: 'VALIDATION_ERROR' }), message: str(), errors: arrayOf(obj({ field: str(), message: str() })) }, ['code', 'message']),
  Skill: obj({ id: str({ format: 'uuid' }), name: str({ example: 'Java' }), retired: bool() }),
  SkillRef: obj({ id: str({ format: 'uuid' }), name: str() }),
  Session: obj({ userId: str({ example: 'user-e1' }), employeeCode: str(), displayName: str(), capabilities: arrayOf(str({ enum: ['EMPLOYEE', 'MANAGER', 'HR', 'HRVP', 'CEO', 'CTO', 'HEAD_HR', 'HEAD_OPS', 'SUPER_ADMIN'] })) }),
  Me: obj({ employeeCode: str(), name: str(), email: str(), capabilities: arrayOf(str()), department: str(), location: str(), role: str(), employmentStatus: str({ enum: ['ACTIVE', 'SERVING_NOTICE', 'INACTIVE'] }), benched: bool(), managerName: str({ nullable: true }),
    postableDepartments: { ...arrayOf(obj({ id: str(), code: str(), name: str() })), description: 'Departments the caller may post a job for: a manager their own, HR the ones they serve' } }),
  ImportResult: obj({ imported: int(), created: int(), updated: int(), madeInactive: int(), benchCount: int() }),
  ImportError: obj({ code: str({ example: 'IMPORT_VALIDATION_FAILED' }), message: str(), errors: arrayOf(obj({ row: int(), field: str(), code: str({ example: 'UNKNOWN_SKILL' }), message: str() })) }),
  PostingInput: obj({
    title: str({ example: 'Senior Java Engineer' }), department: str({ example: 'Data Labs', description: 'Name, code or id' }), location: str({ example: 'Bengaluru' }),
    role: str({ example: 'SENIOR_ENGINEER' }), openings: int({ minimum: 1, example: 2 }), minExperienceYears: { type: 'number', example: 3 }, maxExperienceYears: { type: 'number', nullable: true, example: 10 },
    mustHaveSkills: arrayOf(str()), goodToHaveSkills: arrayOf(str()), description: str(), closingDate: date(),
    hiringManagerCode: str({ description: 'Required when HR posts; a manager posts as the hiring manager' })
  }, ['title', 'department', 'location', 'role', 'openings', 'closingDate']),
  Posting: obj({
    id: str({ example: 'JOB-000001' }), title: str(), department: str(), location: str(), role: str(), openings: int(), minExperienceYears: { type: 'number' }, maxExperienceYears: { type: 'number', nullable: true },
    mustHaveSkills: arrayOf(ref('SkillRef')), goodToHaveSkills: arrayOf(ref('SkillRef')), description: str(), closingDate: date(),
    status: str({ enum: ['DRAFT', 'OPEN', 'CLOSED', 'WITHDRAWN'] }), closedReason: str({ nullable: true, enum: ['CLOSING_DATE', 'FILLED'] }), needsReassignment: bool(),
    postedBy: obj({ employeeCode: str(), name: str() }), hiringManager: obj({ employeeCode: str(), name: str() }), publishedAt: str({ format: 'date-time', nullable: true }), createdAt: str({ format: 'date-time' })
  }),
  Opening: obj({
    id: str({ example: 'JOB-000001' }), title: str(), department: str(), location: str(), role: str(), openings: int(), closingDate: date(), minExperienceYears: { type: 'number' }, maxExperienceYears: { type: 'number', nullable: true },
    description: str(), matchPercent: int({ minimum: 0, maximum: 100 }), experienceMet: bool(), relocation: bool(), missingMustHave: int(),
    mustHaveSkills: arrayOf(obj({ id: str(), name: str(), matched: bool() })), goodToHaveSkills: arrayOf(obj({ id: str(), name: str(), matched: bool() })), applied: bool()
  }),
  ApplicationStatus: str({ enum: ['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS', 'SELECTED', 'TRANSFERRED', 'MANAGER_REJECTED', 'NOT_SHORTLISTED', 'INTERVIEW_REJECTED', 'WITHDRAWN', 'POSITION_FILLED', 'POSTING_CLOSED', 'POSTING_WITHDRAWN', 'EMPLOYEE_LEFT'] }),
  Application: obj({
    applicationId: str({ example: 'APP-000001' }), status: ref('ApplicationStatus'), statusLabel: str({ example: 'Selected — joining on 15 Feb 2027' }),
    posting: obj({ id: str(), title: str(), department: str(), location: str(), role: str() }),
    employee: obj({ employeeCode: str(), name: str(), department: str(), location: str(), benched: bool() }),
    matchPercent: int(), experienceMet: bool(), relocation: bool(), matchedSkills: arrayOf(ref('SkillRef')), missingSkills: arrayOf(ref('SkillRef')),
    appliedAt: str({ format: 'date-time' }), releaseDate: date(), effectiveDate: date(), managerDecision: str({ nullable: true, enum: ['APPROVED', 'REJECTED', 'SKIPPED'] }),
    managerComment: str({ description: 'Only the current manager and the employee’s HR receive this field' }),
    shortlistDecision: str({ nullable: true, enum: ['SHORTLISTED', 'NOT_SHORTLISTED'] }), shortlistReason: str({ description: 'Only the hiring manager and the employee’s HR receive this field' }), blockedReason: str({ nullable: true })
  }),
  Progress: obj({
    stages: arrayOf(obj({ name: str({ enum: ['Applied', 'Manager review', 'Shortlist', 'Interviews', 'Selected', 'Transferred'] }), state: str({ enum: ['DONE', 'CURRENT', 'PENDING', 'SKIPPED', 'ENDED'] }) })),
    pendingWith: obj({ role: str({ enum: ['CURRENT_MANAGER', 'HIRING_MANAGER', 'HR'] }), name: str({ nullable: true }) }), ended: bool()
  }),
  InterviewRound: obj({
    id: str({ format: 'uuid' }), seq: int(), name: str({ example: 'Technical' }), scheduledAt: str({ format: 'date-time' }), mode: str({ enum: ['IN_PERSON', 'ONLINE'] }),
    venueOrLink: str({ nullable: true }), interviewers: str({ example: 'Ravi, Sana' }), notes: str({ nullable: true }), result: str({ nullable: true, enum: ['PASSED', 'FAILED', 'NO_SHOW'] }),
    feedback: str({ nullable: true }), resultAt: str({ format: 'date-time', nullable: true }), cancelled: bool()
  }),
  RoundInput: obj({ name: str(), scheduledAt: str({ format: 'date-time', example: '2027-01-20T10:00:00Z' }), mode: str({ enum: ['IN_PERSON', 'ONLINE'] }), venueOrLink: str(), interviewers: arrayOf(str()), notes: str() }, ['name', 'scheduledAt', 'mode', 'interviewers']),
  Notification: obj({ id: str({ format: 'uuid' }), type: str({ example: 'MANAGER_APPROVED' }), title: str(), body: str(), link: str({ nullable: true }), read: bool(), createdAt: str({ format: 'date-time' }) }),
  Applicant: obj({
    applicationId: str(), employee: obj({ name: str(), department: str(), location: str(), benched: bool() }), tag: str({ nullable: true, example: 'Bench' }), experienceYears: { type: 'number' }, skills: arrayOf(str()),
    matchPercent: int(), experienceMet: bool(), relocation: bool(), matchedSkills: arrayOf(ref('SkillRef')), missingSkills: arrayOf(ref('SkillRef')), releaseDate: date(), status: ref('ApplicationStatus'), statusLabel: str(), appliedAt: str({ format: 'date-time' })
  }),
  Summary: obj({
    period: obj({ from: date(), to: date() }),
    postings: obj({ totals: obj({ published: int(), open: int(), closed: int(), withdrawn: int() }), byDepartment: arrayOf(obj({ department: str(), published: int(), open: int(), closed: int(), withdrawn: int() })) }),
    applications: obj({ total: int(), byStatus: { type: 'object', additionalProperties: int() }, reached: obj({ applied: int(), released: int(), shortlisted: int(), interviewed: int(), selected: int(), transferred: int() }) }),
    managerDecisions: obj({ decided: int(), averageDaysToDecide: { type: 'number', nullable: true }, waitedMoreThanFiveDays: int(), stillWaitingMoreThanFiveDays: int() }),
    timeToFill: obj({ filledPostings: int(), averageDaysToFill: { type: 'number', nullable: true } }),
    movement: arrayOf(obj({ department: str(), movedIn: int(), movedOut: int(), net: int() })),
    benchCount: int(), rejections: obj({ byManager: int(), notShortlisted: int(), afterInterview: int() })
  })
};

const paths: Record<string, Record<string, Json>> = {
  '/api/health': { get: op({ tag: 'System', summary: 'Health check', public: true, responses: { '200': R.ok(obj({ status: str({ example: 'ok' }) })) } }) },

  '/api/v1/auth/accounts': { get: op({ tag: 'Sign-in', summary: 'List the accounts that can sign in', description: 'Demonstration sign-in (switched on by configuration). Searchable by name or employee code.', public: true,
    params: [query('q', str(), 'Part of a name, or a code')], responses: { '200': R.ok(page(obj({ userId: str(), displayName: str(), employeeCode: str(), department: str(), roles: arrayOf(str()) }))), '503': R.err('Sign-in is switched off (AUTH_DISABLED)') } }) },
  '/api/v1/auth/session': {
    post: op({ tag: 'Sign-in', summary: 'Sign in as an account', description: 'Sets the `portal_session` cookie (HttpOnly).', public: true, request: body(obj({ userId: str({ example: 'user-e1' }) }, ['userId'])),
      responses: { '201': R.ok(ref('Session'), 'Signed in'), '400': R.invalid, '403': R.err('ACCOUNT_NOT_ACTIVE'), '404': R.err('ACCOUNT_NOT_FOUND'), '503': R.err('AUTH_DISABLED') } }),
    get: op({ tag: 'Sign-in', summary: 'The current session', responses: { '200': R.ok(ref('Session')) } }),
    delete: op({ tag: 'Sign-in', summary: 'Sign out', public: true, responses: { '204': R.ok(undefined, 'Signed out') } })
  },
  '/api/v1/me': { get: op({ tag: 'Sign-in', summary: 'Who am I, and what may I do', description: 'Capabilities are derived from the data on every request: MANAGER (has direct reports), HR (serves a department), HRVP, the head roles and SUPER_ADMIN.', responses: { '200': R.ok(ref('Me')) } }) },
  '/api/v1/reference': { get: op({ tag: 'Reference', summary: 'Departments, locations and roles for the pickers', responses: { '200': R.ok(obj({ departments: arrayOf(obj({ id: str(), code: str(), name: str() })), locations: arrayOf(obj({ id: str(), code: str(), name: str() })), roles: arrayOf(obj({ id: str(), code: str(), name: str() })) })) } }) },

  '/api/v1/skills': { get: op({ tag: 'Skills', summary: 'The skills master list', params: [query('includeRetired', bool(), 'Include retired skills')], responses: { '200': R.ok(page(ref('Skill'))) } }) },
  '/api/v1/admin/skills': { post: op({ tag: 'Skills', summary: 'Add a skill (Super Administrator)', request: body(obj({ name: str({ maxLength: 60, example: 'Rust' }) }, ['name'])),
    responses: { '201': R.ok(ref('Skill'), 'Created'), '400': R.invalid, '403': e403, '409': R.err('SKILL_EXISTS: same name ignoring case and spacing') } }) },
  '/api/v1/admin/skills/{id}': { patch: op({ tag: 'Skills', summary: 'Rename or retire a skill (Super Administrator)', params: [idParam('id', 'uuid', 'Skill id')],
    request: body(obj({ name: str(), retired: bool() })), responses: { '200': R.ok(ref('Skill')), '400': R.invalid, '403': e403, '404': R.err('SKILL_NOT_FOUND'), '409': R.err('SKILL_EXISTS') } }) },

  '/api/v1/admin/employees/import-template': { get: op({ tag: 'Employee import', summary: 'Download the Excel template (Super Administrator)', description: 'Built from the live skills list and reference data.',
    responses: { '200': { description: 'The .xlsx template', content: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { schema: str({ format: 'binary' }) } } }, '403': e403 } }) },
  '/api/v1/admin/employees/import': { post: op({ tag: 'Employee import', summary: 'Import employees from Excel (Super Administrator)',
    description: 'All or nothing. The file replaces each listed employee’s profile; anyone missing becomes inactive and their live applications end. A blank Reporting Manager means the employee is on the Bench.',
    multipart: obj({ file: str({ format: 'binary' }) }, ['file']),
    responses: { '200': R.ok(ref('ImportResult')), '400': R.invalid, '403': e403, '413': R.err('FILE_TOO_LARGE'),
      '422': { description: 'IMPORT_VALIDATION_FAILED, UNKNOWN_SKILL, SKILL_RETIRED or HR_ASSIGNMENT_CONFLICT. Nothing was imported.', content: json(ref('ImportError')) } } }) },

  '/api/v1/job-postings': {
    post: op({ tag: 'Job postings', summary: 'Save a draft posting', description: 'A manager posts for their own department; HR posts for a department they serve and must name the hiring manager.', request: body(ref('PostingInput')),
      responses: { '201': R.ok(ref('Posting'), 'Draft saved'), '400': R.invalid, '403': R.err('NOT_ALLOWED_TO_POST'), '422': R.err('SKILL_NOT_IN_MASTER or SKILL_REPEATED') } }),
    get: op({ tag: 'Job postings', summary: 'My postings (HR also sees the departments they serve)', params: [query('status', str({ enum: ['DRAFT', 'OPEN', 'CLOSED', 'WITHDRAWN'] }), 'Filter'), query('mine', bool(), 'Only my own'), ...paging], responses: { '200': R.ok(page(ref('Posting'))) } })
  },
  '/api/v1/job-postings/{id}': {
    get: op({ tag: 'Job postings', summary: 'One posting', params: [postingId], responses: { '200': R.ok(ref('Posting')), '404': e404 } }),
    patch: op({ tag: 'Job postings', summary: 'Edit a draft', description: 'A published posting cannot be edited. Withdraw it and post a new one.', params: [postingId], request: body(ref('PostingInput')),
      responses: { '200': R.ok(ref('Posting')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('POSTING_NOT_DRAFT') } }),
    delete: op({ tag: 'Job postings', summary: 'Delete a draft', params: [postingId], responses: { '204': R.ok(undefined, 'Deleted'), '403': e403, '404': e404, '409': R.err('POSTING_NOT_DRAFT') } })
  },
  '/api/v1/job-postings/{id}/publish': { post: op({ tag: 'Job postings', summary: 'Publish a draft', description: 'Needs at least one must-have skill and a closing date in the future.', params: [postingId],
    responses: { '200': R.ok(ref('Posting')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('POSTING_NOT_DRAFT') } }) },
  '/api/v1/job-postings/{id}/withdrawal': { post: op({ tag: 'Job postings', summary: 'Withdraw an open posting', description: 'Ends every live application against it and tells each employee and manager.', params: [postingId],
    responses: { '200': R.ok(ref('Posting')), '403': e403, '404': e404, '409': R.err('POSTING_NOT_OPEN') } }) },
  '/api/v1/job-postings/{id}/reassignment': { post: op({ tag: 'Job postings', summary: 'HR hands a posting to a new owner', description: 'For a posting whose owner left or moved (`needsReassignment`).', params: [postingId],
    request: body(obj({ ownerCode: str({ example: 'M3' }) }, ['ownerCode'])), responses: { '200': R.ok(ref('Posting')), '404': e404, '409': R.err('POSTING_NOT_ACTIVE'), '422': R.err('INVALID_OWNER') } }) },
  '/api/v1/job-postings/{id}/applicants': { get: op({ tag: 'Applicants', summary: 'Released applicants, ranked by match (hiring manager only)', description: 'Applicants still waiting for their own manager are counted, never listed.',
    params: [postingId, ...paging], responses: { '200': R.ok(obj({ items: arrayOf(ref('Applicant')), total: int(), counts: obj({ waitingForCurrentManager: int(), released: int(), awaitingShortlist: int(), notShortlisted: int(), closedBeforeShortlist: int(), shortlisted: int(), inInterviews: int(), notSelected: int(), selected: int(), closedAfterShortlist: int() }) })), '404': e404 } }) },
  '/api/v1/job-postings/{id}/applicants/{applicationId}': { get: op({ tag: 'Applicants', summary: 'One released applicant', params: [postingId, idParam('applicationId', 'APP-000001', 'Application number')],
    responses: { '200': R.ok(ref('Applicant')), '404': e404 } }) },

  '/api/v1/job-openings': { get: op({ tag: 'Applying', summary: 'Open postings for me, best match first', description: 'Excludes postings I was rejected from and postings that match my own department, location and role.', params: paging,
    responses: { '200': R.ok(obj({ items: arrayOf(ref('Opening')), total: int(), canApply: bool() })) } }) },
  '/api/v1/job-openings/{id}': { get: op({ tag: 'Applying', summary: 'One opening, with my matched and missing skills', params: [postingId], responses: { '200': R.ok(ref('Opening')), '404': e404 } }) },
  '/api/v1/job-openings/{id}/applications': { post: op({ tag: 'Applying', summary: 'Apply', description: 'The match percentage is recorded now and never changes. A Bench employee skips the manager step.', params: [postingId],
    responses: { '201': R.ok(obj({ applicationId: str(), status: ref('ApplicationStatus'), matchPercent: int(), experienceMet: bool(), bench: bool() }), 'Applied'),
      '403': R.err('NOT_ELIGIBLE: serving notice'), '404': e404, '409': R.err('POSTING_NOT_OPEN, ALREADY_APPLIED, ACTIVE_APPLICATION_EXISTS or PREVIOUSLY_REJECTED'), '422': R.err('SAME_ASSIGNMENT or OWN_POSTING') } }) },
  '/api/v1/applications/{id}/withdrawal': { post: op({ tag: 'Applying', summary: 'Withdraw my application', params: [appId], responses: { '200': R.ok(obj({ applicationId: str(), status: str() })), '404': e404, '409': R.err('APPLICATION_NOT_WITHDRAWABLE') } }) },

  '/api/v1/manager/decisions': { get: op({ tag: 'Manager decision', summary: 'Applications waiting for my decision, or my past decisions', params: [query('scope', str({ enum: ['pending', 'history'], default: 'pending' }), 'Which list'), ...paging],
    responses: { '200': R.ok(page(ref('Application'))), '403': e403 } }) },
  '/api/v1/applications/{id}/manager-decision': { post: op({ tag: 'Manager decision', summary: 'Approve with a release date, or reject with a comment', description: 'Only the employee’s current manager. The comment is never shown to the employee.', params: [appId],
    request: body({ oneOf: [obj({ decision: str({ enum: ['APPROVED'] }), releaseDate: date() }, ['decision', 'releaseDate']), obj({ decision: str({ enum: ['REJECTED'] }), comment: str({ maxLength: 500 }) }, ['decision', 'comment'])] }),
    responses: { '200': R.ok(ref('Application')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('NOT_PENDING_MANAGER') } }) },
  '/api/v1/applications/{id}/release-date': { patch: op({ tag: 'Manager decision', summary: 'Bring the release date earlier', description: 'Never later.', params: [appId], request: body(obj({ releaseDate: date() }, ['releaseDate'])),
    responses: { '200': R.ok(ref('Application')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('NO_RELEASE_DATE'), '422': R.err('RELEASE_DATE_NOT_EARLIER or RELEASE_DATE_LOCKED') } }) },
  '/api/v1/applications/{id}/reminders': { post: op({ tag: 'Manager decision', summary: 'HR reminds the manager (bell icon)', description: 'At most one every 5 days. No escalation.', params: [appId],
    responses: { '201': R.ok(obj({ sentAt: str({ format: 'date-time' }) })), '403': e403, '404': e404, '409': R.err('NOT_PENDING_MANAGER'), '429': R.err('REMINDER_TOO_SOON') } }) },

  '/api/v1/applications/{id}/shortlist-decision': { post: op({ tag: 'Applicants', summary: 'Shortlist for interview, or decline with a reason (hiring manager)', description: 'For a released applicant (or a Bench applicant). HR can schedule interviews only after shortlisting. The reason is never shown to the employee.', params: [appId],
    request: body({ oneOf: [obj({ decision: str({ enum: ['SHORTLISTED'] }) }, ['decision']), obj({ decision: str({ enum: ['NOT_SHORTLISTED'] }), reason: str({ maxLength: 500 }) }, ['decision', 'reason'])] }),
    responses: { '200': R.ok(ref('Application')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('NOT_AWAITING_SHORTLIST') } }) },

  '/api/v1/hr/interviews': { get: op({ tag: 'Interviews', summary: 'HR worklist: applications at the interview stage', params: [query('status', ref('ApplicationStatus'), 'Defaults to released, in interviews and selected'), ...paging],
    responses: { '200': R.ok(page(obj({ applicationId: str(), interviewRounds: arrayOf(ref('InterviewRound')) }))), '403': e403 } }) },
  '/api/v1/applications/{id}/interview-rounds': { post: op({ tag: 'Interviews', summary: 'Schedule a round (HR)', description: 'Any number of rounds, one at a time. The employee is told by email and in the app. An overlap with another interview is a warning only.', params: [appId], request: body(ref('RoundInput')),
    responses: { '201': R.ok({ allOf: [ref('InterviewRound'), obj({ warnings: arrayOf(obj({ code: str({ example: 'INTERVIEW_OVERLAP' }), message: str() })) })] }, 'Scheduled'), '400': R.invalid, '403': e403, '404': e404, '409': R.err('NOT_IN_INTERVIEW_STAGE or ROUND_PENDING') } }) },
  '/api/v1/applications/{id}/interview-rounds/{roundId}': { patch: op({ tag: 'Interviews', summary: 'Reschedule or cancel a round (HR)', params: [appId, idParam('roundId', 'uuid', 'Round id')],
    request: body({ ...obj({ name: str(), scheduledAt: str({ format: 'date-time' }), mode: str(), venueOrLink: str(), interviewers: arrayOf(str()), notes: str(), cancelled: { type: 'boolean', enum: [true] } }) }),
    responses: { '200': R.ok(ref('InterviewRound')), '400': R.invalid, '403': e403, '404': e404, '409': R.err('ROUND_CLOSED') } }) },
  '/api/v1/applications/{id}/interview-rounds/{roundId}/result': { post: op({ tag: 'Interviews', summary: 'Record or correct a round result (HR)', description: 'FAILED or NO_SHOW rejects the application. A wrong result can be corrected until the employee is selected; each correction is audited.', params: [appId, idParam('roundId', 'uuid', 'Round id')],
    request: body(obj({ result: str({ enum: ['PASSED', 'FAILED', 'NO_SHOW'] }), feedback: str() }, ['result'])), responses: { '200': R.ok(ref('InterviewRound')), '403': e403, '404': e404, '409': R.err('ALREADY_SELECTED, NOT_IN_INTERVIEW_STAGE or ROUND_CLOSED') } }) },
  '/api/v1/applications/{id}/selection': { post: op({ tag: 'Interviews', summary: 'Select the employee (HR)', description: 'Final. Needs every round passed. Safe against two selections for the last opening. The effective date is the later of the release date and today.', params: [appId],
    responses: { '200': R.ok(obj({ applicationId: str(), status: str({ enum: ['SELECTED'] }), effectiveDate: date() })), '403': e403, '404': e404, '409': R.err('NO_PASSED_ROUND, ALREADY_SELECTED, NOT_IN_INTERVIEW_STAGE or POSITION_FILLED') } }) },

  '/api/v1/applications': { get: op({ tag: 'Progress', summary: 'Applications as I may see them', params: [query('view', str({ enum: ['mine', 'team', 'assigned'], default: 'mine' }), 'mine: my own; team: my direct reports; assigned: the employees I am HR for'), query('status', ref('ApplicationStatus'), 'Filter'), ...paging],
    responses: { '200': R.ok(page({ allOf: [ref('Application'), ref('Progress')] })), '400': R.invalid, '403': e403 } }) },
  '/api/v1/applications/{id}': { get: op({ tag: 'Progress', summary: 'One application with its five stages and who it is pending with', params: [appId],
    responses: { '200': R.ok({ allOf: [ref('Application'), ref('Progress'), obj({ interviewRounds: arrayOf(ref('InterviewRound')) })] }), '404': e404 } }) },

  '/api/v1/admin/transfers/process-due': { post: op({ tag: 'Transfers', summary: 'Apply due transfers now (Super Administrator)', description: 'The same job also runs on a timer and whenever progress is read. Safe to run repeatedly.',
    request: { required: false, content: json(obj({ asOf: date('2027-02-15') })) }, responses: { '200': R.ok(obj({ processed: int(), blocked: int(), cancelled: int(), alreadyDone: int() })), '400': R.invalid, '403': e403 } }) },

  '/api/v1/notifications': { get: op({ tag: 'Notifications', summary: 'My notifications', params: [query('unread', bool(), 'Only unread'), ...paging], responses: { '200': R.ok(page(ref('Notification'))) } }) },
  '/api/v1/notifications/unread-count': { get: op({ tag: 'Notifications', summary: 'How many are unread (the bell)', responses: { '200': R.ok(obj({ count: int() })) } }) },
  '/api/v1/notifications/{id}/read': { post: op({ tag: 'Notifications', summary: 'Mark one as read', params: [idParam('id', 'uuid', 'Notification id')], responses: { '204': R.ok(undefined, 'Read'), '404': e404 } }) },
  '/api/v1/notifications/read-all': { post: op({ tag: 'Notifications', summary: 'Mark all as read', responses: { '204': R.ok(undefined, 'Done') } }) },
  '/api/v1/hr/notification-failures': { get: op({ tag: 'Notifications', summary: 'Emails that could not be sent to my employees (HR)', params: paging,
    responses: { '200': R.ok(page(obj({ id: str(), recipient: str(), type: str(), error: str(), createdAt: str({ format: 'date-time' }) }))), '403': e403 } }) },

  '/api/v1/oversight/summary': { get: op({ tag: 'Oversight', summary: 'Totals by department for the heads', description: 'CEO, CTO, Head of HR, Head of Operations and the Super Administrator. Never an individual application, employee or comment.',
    params: [query('from', date('2027-01-01'), 'Start (default: 90 days before `to`)'), query('to', date('2027-03-31'), 'End (default: today)')], responses: { '200': R.ok(ref('Summary')), '400': R.invalid, '403': e403 } }) }
};

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Internal Job Mobility API',
    version: '1.0.0',
    description: 'Internal job postings and employee moves for the One-Point Employee Portal. Sign in first (`POST /api/v1/auth/session`) — in Swagger UI the cookie is kept by the browser, so just execute the call.\n\nErrors are `{ "code", "message" }`; validation errors also carry `errors: [{ field, message }]`. A record the caller may not see answers 404.'
  },
  servers: [{ url: '/' }],
  tags: ['System', 'Sign-in', 'Reference', 'Skills', 'Employee import', 'Job postings', 'Applicants', 'Applying', 'Manager decision', 'Interviews', 'Progress', 'Transfers', 'Notifications', 'Oversight'].map((name) => ({ name })),
  components: { securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'portal_session' } }, schemas },
  paths
};
