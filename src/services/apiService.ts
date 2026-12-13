import {
  ActivityProgressRecord,
  AgeGroup,
  AssessmentDomain,
  AssessmentSessionRecord,
  ChildProfile,
  ClassroomRecord,
  HandwritingAnalysisRecord,
  LearningActivityType,
  MascotId,
  ParentProfile,
  QuestionResponseRecord,
  QuestAssignment,
  TeacherProfile,
} from '../types/app';

export class BackendDisconnectedError extends Error {
  constructor(message = 'Backend not connected') {
    super(message);
    this.name = 'BackendDisconnectedError';
  }
}

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new BackendDisconnectedError('Backend not connected. Unable to reach the server.');
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new BackendDisconnectedError('Backend not connected. API server did not respond.');
  }

  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new ApiRequestError(data.error || 'Request failed.', response.status);
  }

  return data;
}

export interface AuthResponse<T> {
  token: string;
  user: T;
}

export async function registerTeacher(input: {
  name: string;
  email: string;
  phone: string;
  schoolName?: string;
  gradeLevel?: string;
  password: string;
}): Promise<TeacherProfile> {
  const res = await requestJson<AuthResponse<TeacherProfile>>('/api/auth/teacher/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function loginTeacher(input: {
  email: string;
  password: string;
}): Promise<TeacherProfile> {
  const res = await requestJson<AuthResponse<TeacherProfile>>('/api/auth/teacher/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function registerParent(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<ParentProfile> {
  const res = await requestJson<AuthResponse<ParentProfile>>('/api/auth/parent/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function loginParent(input: {
  email: string;
  password: string;
}): Promise<ParentProfile> {
  const res = await requestJson<AuthResponse<ParentProfile>>('/api/auth/parent/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function registerChild(input: {
  name: string;
  age: number;
  schoolName: string;
  mascot: MascotId;
  secretPinIcons: string[];
  parentId: string;
  teacherId: string;
}): Promise<ChildProfile> {
  const res = await requestJson<AuthResponse<ChildProfile>>('/api/auth/child/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function loginChild(input: {
  name: string;
  mascot?: MascotId;
  secretPinIcons: string[];
}): Promise<ChildProfile> {
  const res = await requestJson<AuthResponse<ChildProfile>>('/api/auth/child/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function fetchCurrentUser(): Promise<TeacherProfile | ParentProfile | ChildProfile | null> {
  try {
    const res = await requestJson<{ user: TeacherProfile | ParentProfile | ChildProfile }>(
      '/api/auth/me'
    );
    return res.user;
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

export interface TeacherDashboardData {
  teacher: TeacherProfile;
  classrooms: ClassroomRecord[];
  students: ChildProfile[];
  assessments: AssessmentSessionRecord[];
  handwritingAnalyses: HandwritingAnalysisRecord[];
  activityProgress: ActivityProgressRecord[];
  assignments: QuestAssignment[];
}

export async function fetchTeacherDashboard(): Promise<TeacherDashboardData> {
  return requestJson<TeacherDashboardData>('/api/teacher/students');
}

export interface TeacherStudentDetailData {
  teacher: TeacherProfile;
  student: ChildProfile;
  assessments: AssessmentSessionRecord[];
  handwritingAnalyses: HandwritingAnalysisRecord[];
  activityProgress: ActivityProgressRecord[];
  assignments: QuestAssignment[];
}

export async function fetchTeacherStudentDetail(
  studentId: string
): Promise<TeacherStudentDetailData> {
  return requestJson<TeacherStudentDetailData>(
    `/api/teacher/students/${encodeURIComponent(studentId)}`
  );
}

export async function addStudentByTeacher(input: {
  name: string;
  age: number;
  schoolName: string;
  parentId: string;
  mascot: MascotId;
  secretPinIcons: string[];
}): Promise<{ student: ChildProfile }> {
  return requestJson<{ student: ChildProfile }>('/api/teacher/students', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function createClassroom(input: {
  name: string;
  gradeLevel: string;
}): Promise<{ classroom: ClassroomRecord }> {
  return requestJson<{ classroom: ClassroomRecord }>('/api/teacher/classrooms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function assignQuestByTeacher(input: {
  studentId: string;
  domain: AssessmentDomain;
  note: string;
}): Promise<{ assignment: QuestAssignment }> {
  return requestJson<{ assignment: QuestAssignment }>('/api/teacher/assignments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function markChildQuestReceived(assignmentId: string): Promise<{ assignment: QuestAssignment }> {
  return requestJson<{ assignment: QuestAssignment }>(
    `/api/child/assignments/${encodeURIComponent(assignmentId)}/received`,
    { method: 'POST' }
  );
}

export async function startChildQuest(assignmentId: string): Promise<{ assignment: QuestAssignment }> {
  return requestJson<{ assignment: QuestAssignment }>(
    `/api/child/assignments/${encodeURIComponent(assignmentId)}/started`,
    { method: 'POST' }
  );
}

export interface ParentDashboardData {
  parent: ParentProfile;
  children: ChildProfile[];
  assessments: AssessmentSessionRecord[];
  handwritingAnalyses: HandwritingAnalysisRecord[];
  activityProgress: ActivityProgressRecord[];
  assignments: QuestAssignment[];
}

export async function fetchParentDashboard(): Promise<ParentDashboardData> {
  return requestJson<ParentDashboardData>('/api/parent/children');
}

export interface ParentChildDetailData {
  parent: ParentProfile;
  child: ChildProfile;
  assessments: AssessmentSessionRecord[];
  handwritingAnalyses: HandwritingAnalysisRecord[];
  activityProgress: ActivityProgressRecord[];
  assignments: QuestAssignment[];
}

export async function fetchParentChildDetail(childId: string): Promise<ParentChildDetailData> {
  return requestJson<ParentChildDetailData>(
    `/api/parent/children/${encodeURIComponent(childId)}`
  );
}

export async function addChildByParent(input: {
  name: string;
  age: number;
  schoolName: string;
  teacherId: string;
  mascot: MascotId;
  secretPinIcons: string[];
}): Promise<{ child: ChildProfile }> {
  return requestJson<{ child: ChildProfile }>('/api/parent/children', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function launchChildFromParent(childId: string): Promise<ChildProfile> {
  const res = await requestJson<AuthResponse<ChildProfile>>('/api/parent/launch-child', {
    method: 'POST',
    body: JSON.stringify({ childId }),
  });
  setAuthToken(res.token);
  return res.user;
}

export interface ChildOverviewData {
  child: ChildProfile;
  assessments: AssessmentSessionRecord[];
  handwritingAnalyses: HandwritingAnalysisRecord[];
  activityProgress: ActivityProgressRecord[];
  assignments: QuestAssignment[];
}

export async function fetchChildOverview(): Promise<ChildOverviewData> {
  return requestJson<ChildOverviewData>('/api/child/overview');
}

export async function submitChildAssessment(input: {
  studentCode?: string;
  domain: AssessmentDomain;
  ageGroup?: AgeGroup;
  questionsAttempted?: number;
  correctAnswers?: number;
  incorrectAnswers?: number;
  attempts?: number;
  completionTimeMs?: number;
  skillsAssessed?: string[];
  questionResponses?: QuestionResponseRecord[];
  scorePct: number;
  starsEarned: number;
  coinsEarned: number;
  avgResponseMs: number;
  errorPatterns: string[];
}): Promise<ChildOverviewData> {
  return requestJson<ChildOverviewData>('/api/child/assessments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function submitHandwritingAnalysis(input: {
  sourceType: 'canvas' | 'upload';
  targetLetter: string;
  fileName?: string | null;
  previewDataUrl: string;
  modelImageDataUrl?: string;
}): Promise<ChildOverviewData & { analysis: HandwritingAnalysisRecord }> {
  return requestJson<ChildOverviewData & { analysis: HandwritingAnalysisRecord }>(
    '/api/child/handwriting',
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
}

export async function retryHandwritingAnalysis(
  analysisId: string
): Promise<{ analysis: HandwritingAnalysisRecord }> {
  return requestJson<{ analysis: HandwritingAnalysisRecord }>(
    `/api/child/handwriting/${encodeURIComponent(analysisId)}/retry`,
    { method: 'POST' }
  );
}

export async function submitLearningActivity(input: {
  activityType: LearningActivityType;
  activityTitle: string;
  questionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  attempts: number;
  completionTimeMs: number;
  skillsPracticed: string[];
  scorePct: number;
  starsEarned: number;
  coinsEarned: number;
  assignmentId?: string;
}): Promise<ChildOverviewData & { activity: ActivityProgressRecord }> {
  return requestJson<ChildOverviewData & { activity: ActivityProgressRecord }>(
    '/api/child/activities',
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
}

export async function performShopAction(itemId: string): Promise<{ child: ChildProfile }> {
  return requestJson<{ child: ChildProfile }>('/api/child/shop', {
    method: 'POST',
    body: JSON.stringify({ itemId }),
  });
}

export async function fetchAiStatus(): Promise<{
  backendConnected: boolean;
  aiConfigured: boolean;
}> {
  return requestJson<{ backendConnected: boolean; aiConfigured: boolean }>('/api/ai/status');
}

export async function askAiGuidance(input: {
  message: string;
  childId?: string;
  history?: Array<{ sender: 'user' | 'assistant'; text: string }>;
}): Promise<{ reply: string }> {
  return requestJson<{ reply: string }>('/api/ai/guide', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function askFloatingAssistant(input: {
  message: string;
  currentRoute: string;
  pageTitle: string;
  pagePurpose: string;
  pageSteps: string[];
  history?: Array<{ sender: 'user' | 'assistant'; text: string }>;
}): Promise<{
  reply?: string;
  useLocalFallback?: boolean;
  aiConfigured: boolean;
  verifiedRole: string;
}> {
  return requestJson('/api/ai/assistant', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
