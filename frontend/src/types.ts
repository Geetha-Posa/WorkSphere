export type UserRole = 'admin' | 'manager' | 'employee';

export type TaskStatus = 'unassigned' | 'assigned' | 'pending review' | 'resolved';

export type ExperienceLevel = 'junior' | 'mid' | 'senior';

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  team: string;
  skills?: string[];
  experienceLevel?: ExperienceLevel | null;
  embeddingStatus?: 'done' | 'failed' | 'skipped';
}

export interface Team {
  _id: string;
  name: string;
  driveFolderId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeamMember {
  _id: string;
  id?: string;
  name: string;
  email: string;
  skills: string[];
  experienceLevel: ExperienceLevel | null;
  activeTaskCount: number;
}

export interface SuggestionBreakdown {
  skillSim: number;
  overlap: number;
  experience: number;
  workloadPenalty: number;
}

export interface EmployeeSuggestion {
  userId: string;
  name: string;
  skills: string[];
  experienceLevel: ExperienceLevel | null;
  finalScore: number;
  breakdown: SuggestionBreakdown;
  matchedSkills: string[];
  activeTasks: number;
  reasons: string[];
}

export interface SuggestResponse {
  suggestions: EmployeeSuggestion[];
  skippedCount: number;
}

export interface TaskAssignee {
  _id: string;
  name: string;
  email?: string;
}

export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskUserRef {
  _id: string;
  name: string;
  email?: string;
}

export interface TaskSubmission {
  note: string | null;
  links: string[];
  submittedAt: string | null;
  submittedBy?: string | TaskUserRef | null;
}

export type TaskHistoryAction = 'assigned' | 'submitted' | 'approved' | 'reassigned';

export interface TaskHistoryEntry {
  action: TaskHistoryAction;
  by?: string | TaskUserRef | null;
  at: string;
  note?: string | null;
  links?: string[];
  deadline?: string | null;
  fromEmployee?: string | TaskUserRef | null;
  toEmployee?: string | TaskUserRef | null;
}

export interface Task {
  id: string;
  _id?: string;
  title: string | null;
  summary?: string | null;
  project?: string | null;
  deadline?: string | null;
  originalDeadline?: string | null;
  priority?: TaskPriority | null;
  status: TaskStatus;
  assignedTo: string | TaskAssignee | null;
  team: string;
  driveFileId?: string;
  filename?: string;
  mimeType?: string | null;
  summaryStatus?: 'done' | 'failed' | null;
  requiredSkills?: string[];
  assignedFromSuggestion?: boolean;
  submission?: TaskSubmission | null;
  managerNote?: string | null;
  resolvedAt?: string | null;
  rating?: number | null;
  reassignCount?: number;
  history?: TaskHistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}
