import React, { useState, useEffect, useCallback } from 'react';
import { EmployeeSuggestion, Task, TeamMember, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';
import { useTeams } from '../context/TeamsContext';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardDescription,
  CardHeader,
  CardTitle,
  Drawer,
  EmptyState,
  ErrorBanner,
  FormField,
  Input,
  Modal,
  ProgressBar,
  Select,
  Skeleton,
  TabButton,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  Textarea,
  Toast,
  getPriorityBadgeTone,
  getStatusBadgeTone,
} from './ui';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

interface ManagerPanelProps {
  currentUser?: User;
}

interface PendingAssignment {
  employeeId: string;
  employeeName: string;
}

export const ManagerPanel: React.FC<ManagerPanelProps> = ({ currentUser }) => {
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  // Suggestion & assignment state
  const [activeSuggestTask, setActiveSuggestTask] = useState<Task | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<EmployeeSuggestion[]>([]);
  const [skippedCount, setSkippedCount] = useState<number>(0);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const [overrideEmployeeId, setOverrideEmployeeId] = useState<string>('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingAssignment | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  // Task filter & Review panel state
  const [statusFilter, setStatusFilter] = useState<'all' | 'unassigned' | 'pending review' | 'resolved'>('all');
  const [activeReviewTask, setActiveReviewTask] = useState<Task | null>(null);
  const [approveRating, setApproveRating] = useState<string>('');
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const [showReassignForm, setShowReassignForm] = useState(false);
  const [reassignEmployeeId, setReassignEmployeeId] = useState<string>('');
  const [reassignDeadline, setReassignDeadline] = useState<string>('');
  const [reassignNote, setReassignNote] = useState<string>('');
  const [confirmReassign, setConfirmReassign] = useState(false);
  const [isReassigning, setIsReassigning] = useState(false);

  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const { getTeamName } = useTeams();
  const teamId = currentUser?.team || '';
  const teamDisplayName = teamId ? getTeamName(teamId) || 'Team' : '—';

  const fetchTasks = useCallback(async () => {
    try {
      const response = await apiFetch('/api/tasks/mine');
      if (response.status === 401) return;
      if (response.ok) {
        const data = await response.json();
        setTasks(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  }, []);

  const fetchTeamMembers = useCallback(async () => {
    try {
      const response = await apiFetch('/api/team/members');
      if (response.status === 401) return;
      if (response.ok) {
        const data = await response.json();
        setTeamMembers(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching team members:', error);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchTeamMembers();
  }, [fetchTasks, fetchTeamMembers]);

  const handleSyncNow = async () => {
    if (isSyncing) return;

    setIsSyncing(true);
    setSyncStatus('Connecting to Google Drive...');
    setSyncError(null);

    try {
      const response = await apiFetch(`/api/drive/sync/${encodeURIComponent(teamId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.status === 401) return;

      const data = await response.json();

      if (response.ok) {
        setSyncStatus(data.message || 'Successfully synced documents.');
        await fetchTasks();
      } else {
        setSyncError(data.message || 'Failed to sync Drive files. Please check server configuration.');
        setSyncStatus(null);
      }
    } catch (error) {
      console.error('Failed to sync Drive files:', error);
      setSyncError('Network error while connecting to server. Please try again later.');
      setSyncStatus(null);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSuggestEmployee = async (task: Task) => {
    const taskId = task._id || task.id;
    setActiveReviewTask(null);
    setActiveSuggestTask(task);
    setIsSuggesting(true);
    setSuggestions([]);
    setSkippedCount(0);
    setSuggestError(null);
    setAssignError(null);
    setAssignSuccess(null);
    setPendingConfirm(null);
    setOverrideEmployeeId('');

    try {
      const [suggestRes] = await Promise.all([
        apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/suggest`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }),
        fetchTeamMembers(),
      ]);

      if (suggestRes.status === 401) return;

      const data = await suggestRes.json().catch(() => ({}));

      if (suggestRes.status === 409) {
        setSuggestError(
          data.message ||
            'Task summary is not ready yet. Please wait until summarization completes.'
        );
        return;
      }

      if (suggestRes.status === 503) {
        setSuggestError(
          data.message ||
            'Matching service is temporarily unavailable. Please try again in a moment.'
        );
        return;
      }

      if (!suggestRes.ok) {
        setSuggestError(data.message || 'Failed to get employee suggestions. Please try again.');
        return;
      }

      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      setSkippedCount(typeof data.skippedCount === 'number' ? data.skippedCount : 0);
    } catch (error) {
      console.error('Error suggesting employees:', error);
      setSuggestError('Network error while requesting suggestions. Please try again.');
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleCloseSuggestPanel = () => {
    setActiveSuggestTask(null);
    setSuggestions([]);
    setSkippedCount(0);
    setSuggestError(null);
    setPendingConfirm(null);
    setAssignError(null);
    setOverrideEmployeeId('');
  };

  const requestAssignConfirm = (employeeId: string, employeeName: string) => {
    setAssignError(null);
    setPendingConfirm({ employeeId, employeeName });
  };

  const handleConfirmAssign = async () => {
    if (!activeSuggestTask || !pendingConfirm || isAssigning) return;

    const taskId = activeSuggestTask._id || activeSuggestTask.id;
    const { employeeId, employeeName } = pendingConfirm;

    setIsAssigning(true);
    setAssignError(null);

    try {
      const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ employeeId }),
      });

      if (response.status === 401) return;

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setAssignError(data.message || 'Failed to assign task. Please try again.');
        return;
      }

      const assignedName =
        data.assignedTo && typeof data.assignedTo === 'object' && data.assignedTo.name
          ? data.assignedTo.name
          : employeeName;

      setTasks((prev) =>
        prev.map((t) => {
          const tid = t._id || t.id;
          if (tid === taskId) {
            return {
              ...t,
              status: 'assigned',
              assignedTo: data.assignedTo || { _id: employeeId, name: assignedName },
              assignedFromSuggestion: data.assignedFromSuggestion,
            };
          }
          return t;
        })
      );

      setAssignSuccess(`Assigned to ${assignedName}`);
      handleCloseSuggestPanel();
      await Promise.all([fetchTasks(), fetchTeamMembers()]);
    } catch (error) {
      console.error('Error assigning task:', error);
      setAssignError('Network error while assigning task. Please try again.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleViewDocument = async (task: Task) => {
    const taskId = task._id || task.id;
    if (!taskId || viewingTaskId) return;

    setViewingTaskId(taskId);
    setDocumentError(null);
    try {
      await viewTaskDocument(taskId, task.filename || task.title || 'document');
    } catch (error) {
      setDocumentError(
        error instanceof Error ? error.message : 'Unable to open document. Please try again.'
      );
    } finally {
      setViewingTaskId(null);
    }
  };

  const getTomorrowDateInputMin = (): string => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const getCurrentAssigneeId = (task: Task): string => {
    if (!task.assignedTo) return '';
    if (typeof task.assignedTo === 'object' && task.assignedTo._id) {
      return task.assignedTo._id;
    }
    return typeof task.assignedTo === 'string' ? task.assignedTo : '';
  };

  const handleOpenReviewPanel = (task: Task) => {
    setActiveSuggestTask(null);
    setActiveReviewTask(task);
    setApproveRating('');
    setConfirmApprove(false);
    setShowReassignForm(false);
    setReassignEmployeeId(getCurrentAssigneeId(task));
    setReassignDeadline('');
    setReassignNote('');
    setConfirmReassign(false);
    setReviewError(null);
  };

  const handleCloseReviewPanel = () => {
    setActiveReviewTask(null);
    setConfirmApprove(false);
    setShowReassignForm(false);
    setConfirmReassign(false);
    setReviewError(null);
  };

  const handleConfirmApprove = async () => {
    if (!activeReviewTask || isApproving) return;
    const taskId = activeReviewTask._id || activeReviewTask.id;

    setIsApproving(true);
    setReviewError(null);

    try {
      const payload: { rating?: number } = {};
      if (approveRating) {
        payload.rating = Number(approveRating);
      }

      const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/approve`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) return;

      const data = await response.json().catch(() => ({}));

      if (response.status === 409) {
        setReviewError(data.message || 'This task can no longer be approved in its current state.');
        setConfirmApprove(false);
        await fetchTasks();
        return;
      }

      if (!response.ok) {
        setReviewError(data.message || 'Failed to approve task. Please try again.');
        setConfirmApprove(false);
        return;
      }

      setReviewSuccess(
        `Approved "${activeReviewTask.title || activeReviewTask.filename || 'task'}" and marked as resolved.`
      );
      handleCloseReviewPanel();
      await Promise.all([fetchTasks(), fetchTeamMembers()]);
    } catch (error) {
      setReviewError('Network error while approving task. Please try again.');
      setConfirmApprove(false);
    } finally {
      setIsApproving(false);
    }
  };

  const handleRequestReassignConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);

    if (!reassignDeadline) {
      setReviewError('Please choose a new future deadline.');
      return;
    }

    const parsedDeadline = new Date(`${reassignDeadline}T23:59:59`);
    if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline.getTime() <= Date.now()) {
      setReviewError('New deadline must be a valid future date.');
      return;
    }

    const trimmedNote = reassignNote.trim();
    if (trimmedNote.length < 10 || trimmedNote.length > 1000) {
      setReviewError('Reassignment note must be between 10 and 1000 characters.');
      return;
    }

    if (!reassignEmployeeId) {
      setReviewError('Please select an employee.');
      return;
    }

    setConfirmReassign(true);
  };

  const handleConfirmReassign = async () => {
    if (!activeReviewTask || isReassigning) return;
    const taskId = activeReviewTask._id || activeReviewTask.id;

    setIsReassigning(true);
    setReviewError(null);

    try {
      const parsedDeadline = new Date(`${reassignDeadline}T23:59:59`);
      const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/reassign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: reassignEmployeeId,
          newDeadline: parsedDeadline.toISOString(),
          note: reassignNote.trim(),
        }),
      });

      if (response.status === 401) return;

      const data = await response.json().catch(() => ({}));

      if (response.status === 409) {
        setReviewError(data.message || 'This task cannot be reassigned in its current state.');
        setConfirmReassign(false);
        await fetchTasks();
        return;
      }

      if (!response.ok) {
        setReviewError(data.message || 'Failed to reassign task. Please try again.');
        setConfirmReassign(false);
        return;
      }

      const targetMember = teamMembers.find((m) => m._id === reassignEmployeeId);
      setReviewSuccess(
        `Reassigned "${activeReviewTask.title || activeReviewTask.filename || 'task'}" to ${
          targetMember ? targetMember.name : 'employee'
        }.`
      );
      handleCloseReviewPanel();
      await Promise.all([fetchTasks(), fetchTeamMembers()]);
    } catch (error) {
      setReviewError('Network error while reassigning task. Please try again.');
      setConfirmReassign(false);
    } finally {
      setIsReassigning(false);
    }
  };

  const getAssigneeName = (task: Task): string | null => {
    if (!task.assignedTo) return null;
    if (typeof task.assignedTo === 'object' && task.assignedTo.name) {
      return task.assignedTo.name;
    }
    if (typeof task.assignedTo === 'string') {
      const match = teamMembers.find((m) => (m._id || m.id) === task.assignedTo);
      if (match) return match.name;
    }
    return null;
  };

  const formatDate = (isoString: string) => {
    if (!isoString) return 'N/A';
    try {
      return new Date(isoString).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return isoString;
    }
  };

  const toPercent = (value: number) => `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;

  const selectedOverrideMember = teamMembers.find((m) => m._id === overrideEmployeeId);
  const unassignedCount = tasks.filter((t) => t.status === 'unassigned').length;
  const pendingReviewCount = tasks.filter((t) => t.status === 'pending review').length;
  const resolvedCount = tasks.filter((t) => t.status === 'resolved').length;
  const filteredTasks =
    statusFilter === 'all' ? tasks : tasks.filter((t) => t.status === statusFilter);

  return (
    <div id="manager-panel" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 id="manager-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
            Manager Panel
          </h1>
          <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
            Manage and sync team documents from Google Drive ({teamDisplayName} team).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge id="synced-files-count" tone="neutral" className="font-mono tabular-nums">
            Files: {tasks.length}
          </Badge>
          <Button
            id="sync-now-button"
            variant="primary"
            loading={isSyncing}
            onClick={handleSyncNow}
          >
            {!isSyncing && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            )}
            <span>{isSyncing ? 'Syncing Drive...' : 'Sync now'}</span>
          </Button>
        </div>
      </div>

      {/* Google Drive Files & Tasks Section */}
      <Card id="synced-drive-files-section">
        <CardHeader>
          <div>
            <CardTitle id="synced-files-heading">
              Synced Team Drive Files ({teamDisplayName})
            </CardTitle>
            <CardDescription>
              Pull files directly from your team's designated Google Drive folder and assign tasks.
            </CardDescription>
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          {syncStatus && (
            <Toast id="sync-status-notice" tone={isSyncing ? 'info' : 'success'}>
              {syncStatus}
            </Toast>
          )}

          {syncError && <ErrorBanner id="sync-error-notice">{syncError}</ErrorBanner>}

          {assignSuccess && (
            <Toast id="assign-success-notice" tone="success" onDismiss={() => setAssignSuccess(null)}>
              {assignSuccess}
            </Toast>
          )}

          {documentError && (
            <ErrorBanner id="manager-document-error" onDismiss={() => setDocumentError(null)}>
              {documentError}
            </ErrorBanner>
          )}

          {reviewSuccess && (
            <Toast id="manager-review-success" tone="success" onDismiss={() => setReviewSuccess(null)}>
              {reviewSuccess}
            </Toast>
          )}

          {/* Task Status Filter Tabs */}
          {tasks.length > 0 && (
            <TabList id="manager-task-filter-tabs">
              <TabButton
                id="filter-tab-all"
                active={statusFilter === 'all'}
                count={tasks.length}
                onClick={() => setStatusFilter('all')}
              >
                All
              </TabButton>
              <TabButton
                id="filter-tab-unassigned"
                active={statusFilter === 'unassigned'}
                count={unassignedCount}
                onClick={() => setStatusFilter('unassigned')}
              >
                Unassigned
              </TabButton>
              <TabButton
                id="filter-tab-pending-review"
                active={statusFilter === 'pending review'}
                count={pendingReviewCount}
                badgeId="pending-review-count-badge"
                highlightBadge
                onClick={() => setStatusFilter('pending review')}
              >
                Pending review
              </TabButton>
              <TabButton
                id="filter-tab-resolved"
                active={statusFilter === 'resolved'}
                count={resolvedCount}
                onClick={() => setStatusFilter('resolved')}
              >
                Resolved
              </TabButton>
            </TabList>
          )}

          {tasks.length === 0 ? (
            <EmptyState
              id="no-synced-files-notice"
              icon={
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
              }
              title={isSyncing ? 'Fetching files from Google Drive...' : 'No Drive files synced yet'}
              description={
                isSyncing
                  ? 'Downloading, extracting, and summarizing team documents.'
                  : 'Click "Sync now" above to load documents from your team folder.'
              }
            />
          ) : filteredTasks.length === 0 ? (
            <EmptyState
              id="no-filtered-tasks-notice"
              title={`No tasks match the "${statusFilter}" filter`}
              description="Switch to another tab above to view tasks in other stages."
            />
          ) : (
            <TableContainer>
              <Table id="synced-files-table">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Task / File</TableHeaderCell>
                    <TableHeaderCell>Project</TableHeaderCell>
                    <TableHeaderCell>Deadline</TableHeaderCell>
                    <TableHeaderCell>Priority</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell className="text-right">Action</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {filteredTasks.map((task) => {
                    const keyId = task._id || task.id || task.driveFileId || '';
                    const displayName = task.title || task.filename || 'Untitled task';
                    const isUnassigned = task.status === 'unassigned';
                    const isPendingReview = task.status === 'pending review';
                    const isSummaryReady = task.summaryStatus === 'done';
                    const assigneeName = getAssigneeName(task);
                    const deadlineMs = task.deadline ? new Date(task.deadline).getTime() : NaN;
                    const taskOverdue =
                      Boolean(task.deadline) &&
                      task.status !== 'resolved' &&
                      Number.isFinite(deadlineMs) &&
                      deadlineMs < Date.now();
                    const isActiveTask =
                      (activeSuggestTask &&
                        (activeSuggestTask._id || activeSuggestTask.id) === (task._id || task.id)) ||
                      (activeReviewTask &&
                        (activeReviewTask._id || activeReviewTask.id) === (task._id || task.id));

                    return (
                      <TableRow key={keyId} id={`drive-file-row-${keyId}`} active={Boolean(isActiveTask)}>
                        <TableCell>
                          <div className="font-medium text-[var(--ws-text)] flex items-center gap-2">
                            <svg
                              className="w-4 h-4 text-[var(--ws-primary)] shrink-0"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M7 21h10a2 2 0 002-2V7.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 1H7a2 2 0 00-2 2v16a2 2 0 002 2z"
                              />
                            </svg>
                            <span>{displayName}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pl-6 mt-1">
                            {task.title && task.filename && (
                              <span className="text-[12px] text-[var(--ws-text-muted)] font-mono">
                                {task.filename}
                              </span>
                            )}
                            {task.summaryStatus === 'failed' ? (
                              <Badge tone="danger">Summary failed</Badge>
                            ) : task.summaryStatus === 'done' ? (
                              <Badge tone="neutral">Summarized</Badge>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell className="text-[var(--ws-text-secondary)]">
                          {task.project || '—'}
                        </TableCell>

                        <TableCell className="whitespace-nowrap tabular-nums">
                          {task.deadline ? (
                            <span
                              className={
                                taskOverdue
                                  ? 'text-[var(--ws-danger-text)] font-medium'
                                  : 'text-[var(--ws-text-secondary)]'
                              }
                            >
                              {new Date(task.deadline).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                              {taskOverdue ? ' (Overdue)' : ''}
                            </span>
                          ) : (
                            <span className="text-[var(--ws-text-muted)]">—</span>
                          )}
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          {task.priority ? (
                            <Badge tone={getPriorityBadgeTone(task.priority)} className="capitalize">
                              {task.priority}
                            </Badge>
                          ) : (
                            <span className="text-[12px] text-[var(--ws-text-muted)]">—</span>
                          )}
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          <Badge tone={getStatusBadgeTone(task.status)} className="capitalize">
                            {task.status === 'pending review'
                              ? `Pending review${assigneeName ? ` · ${assigneeName}` : ''}`
                              : task.status === 'resolved'
                                ? `Resolved${assigneeName ? ` · ${assigneeName}` : ''}`
                                : task.status === 'assigned'
                                  ? assigneeName
                                    ? `Assigned · ${assigneeName}`
                                    : 'Assigned'
                                  : 'Unassigned'}
                          </Badge>
                        </TableCell>

                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              id={`manager-view-doc-btn-${keyId}`}
                              variant="secondary"
                              size="sm"
                              disabled={Boolean(viewingTaskId)}
                              onClick={() => handleViewDocument(task)}
                            >
                              {viewingTaskId === (task._id || task.id) ? 'Opening...' : 'View document'}
                            </Button>
                            {isPendingReview && (
                              <Button
                                id={`review-task-btn-${keyId}`}
                                variant="primary"
                                size="sm"
                                onClick={() => handleOpenReviewPanel(task)}
                              >
                                Review
                              </Button>
                            )}
                            {isUnassigned && (
                              <Button
                                id={`suggest-employee-btn-${keyId}`}
                                variant="primary"
                                size="sm"
                                disabled={!isSummaryReady}
                                title={!isSummaryReady ? 'Summary not ready' : undefined}
                                onClick={() => handleSuggestEmployee(task)}
                              >
                                Suggest employee
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {/* Review Pending Submission Drawer */}
      {activeReviewTask && (
        <Drawer
          id="manager-review-panel"
          title={
            <>
              Review Submission:{' '}
              <span className="text-[#4B5563] font-medium">
                "{activeReviewTask.title || activeReviewTask.filename || 'Task'}"
              </span>
            </>
          }
          subtitle={
            <>
              Submitted by {getAssigneeName(activeReviewTask) || 'employee'}
              {activeReviewTask.submission?.submittedAt
                ? ` on ${formatDate(activeReviewTask.submission.submittedAt)}`
                : ''}
            </>
          }
          onClose={handleCloseReviewPanel}
          closeButtonId="close-review-panel-btn"
          headerActions={
            <Button
              id="review-panel-view-doc-btn"
              variant="secondary"
              size="sm"
              disabled={Boolean(viewingTaskId)}
              onClick={() => handleViewDocument(activeReviewTask)}
            >
              {viewingTaskId === (activeReviewTask._id || activeReviewTask.id)
                ? 'Opening...'
                : 'View document'}
            </Button>
          }
        >
          {reviewError && <ErrorBanner id="manager-review-error">{reviewError}</ErrorBanner>}

          {/* Employee submission note & links */}
          <div className="space-y-4">
            <div className="min-w-0">
              <h3 className="text-[13px] leading-[1.5] font-semibold text-[#4B5563] uppercase tracking-wider mb-1.5">
                Employee Note
              </h3>
              <p className="text-[15px] leading-[1.5] text-[#111827] whitespace-pre-wrap break-words bg-slate-50 border border-slate-200 rounded-[10px] p-4">
                {activeReviewTask.submission?.note || 'No note provided.'}
              </p>
            </div>

            <div className="min-w-0">
              <h3 className="text-[13px] leading-[1.5] font-semibold text-[#4B5563] uppercase tracking-wider mb-1.5">
                Submitted Links
              </h3>
              {activeReviewTask.submission?.links &&
              activeReviewTask.submission.links.length > 0 ? (
                <ul className="space-y-2">
                  {activeReviewTask.submission.links.map((url) => (
                    <li key={url} className="min-w-0">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[14px] leading-[1.5] font-mono text-[var(--ws-primary)] hover:underline break-all"
                      >
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-[14px] leading-[1.5] text-[#4B5563]">No links provided.</span>
              )}
            </div>
          </div>

          {/* Approve confirmation Modal */}
          {confirmApprove && (
            <Modal
              id="approve-confirm-box"
              title="Approve Submission"
              actions={
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isApproving}
                    onClick={() => setConfirmApprove(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    id="confirm-approve-btn"
                    variant="success"
                    size="sm"
                    loading={isApproving}
                    onClick={handleConfirmApprove}
                  >
                    {isApproving ? 'Approving...' : 'Confirm Approve'}
                  </Button>
                </>
              }
            >
              Approve this submission and mark the task as resolved
              {approveRating ? ` with a ${approveRating}/5 rating` : ''}?
            </Modal>
          )}

          {/* Approve & Reassign controls */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Rating (optional)" htmlFor="approve-rating-select">
                <Select
                  id="approve-rating-select"
                  value={approveRating}
                  onChange={(e) => setApproveRating(e.target.value)}
                  className="text-[14px]"
                >
                  <option value="">No rating</option>
                  <option value="1">1 - Needs major work</option>
                  <option value="2">2 - Below expectations</option>
                  <option value="3">3 - Meets expectations</option>
                  <option value="4">4 - Exceeds expectations</option>
                  <option value="5">5 - Outstanding</option>
                </Select>
              </FormField>

              <Button
                id="approve-task-btn"
                variant="success"
                size="md"
                disabled={isApproving || isReassigning}
                onClick={() => {
                  setReviewError(null);
                  setConfirmReassign(false);
                  setConfirmApprove(true);
                }}
              >
                Approve
              </Button>
            </div>

            <Button
              id="toggle-reassign-form-btn"
              variant="secondary"
              size="md"
              onClick={() => {
                setConfirmApprove(false);
                setConfirmReassign(false);
                setReviewError(null);
                setShowReassignForm((prev) => !prev);
              }}
            >
              {showReassignForm ? 'Hide Reassign' : 'Reassign'}
            </Button>
          </div>

          {/* Reassign form */}
          {showReassignForm && (
            <form
              id="reassign-task-form"
              onSubmit={handleRequestReassignConfirm}
              className="space-y-4 bg-slate-50 p-6 rounded-[12px] border border-slate-200"
            >
              <h3 className="text-[16px] leading-[1.5] font-semibold text-[#111827]">Reassign Task</h3>

              {confirmReassign && (
                <Modal
                  id="reassign-confirm-box"
                  title="Confirm Reassignment"
                  actions={
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isReassigning}
                        onClick={() => setConfirmReassign(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        id="confirm-reassign-btn"
                        variant="primary"
                        size="sm"
                        loading={isReassigning}
                        onClick={handleConfirmReassign}
                      >
                        {isReassigning ? 'Reassigning...' : 'Confirm Reassign'}
                      </Button>
                    </>
                  }
                >
                  Reassign this task to{' '}
                  <span className="font-semibold text-[var(--ws-text)]">
                    {teamMembers.find((m) => m._id === reassignEmployeeId)?.name || 'selected employee'}
                  </span>{' '}
                  with deadline <span className="font-semibold text-[var(--ws-text)]">{reassignDeadline}</span>?
                </Modal>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Assign to Employee" htmlFor="reassign-employee-select">
                  <Select
                    id="reassign-employee-select"
                    required
                    value={reassignEmployeeId}
                    onChange={(e) => setReassignEmployeeId(e.target.value)}
                  >
                    <option value="">Select an employee...</option>
                    {teamMembers.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.name} ({member.activeTaskCount} active{' '}
                        {member.activeTaskCount === 1 ? 'task' : 'tasks'})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="New Deadline" htmlFor="reassign-deadline-input">
                  <Input
                    id="reassign-deadline-input"
                    type="date"
                    required
                    min={getTomorrowDateInputMin()}
                    value={reassignDeadline}
                    onChange={(e) => setReassignDeadline(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField
                label="Manager Note (10–1000 characters)"
                htmlFor="reassign-note-input"
                rightMeta={
                  <span className="text-[13px] leading-[1.5] font-mono tabular-nums text-[#4B5563]">
                    {reassignNote.trim().length} / 1000
                  </span>
                }
              >
                <Textarea
                  id="reassign-note-input"
                  rows={3}
                  required
                  value={reassignNote}
                  onChange={(e) => setReassignNote(e.target.value)}
                  placeholder="Explain what needs to be revised or updated..."
                />
              </FormField>

              <Button id="submit-reassign-btn" type="submit" variant="primary" size="sm" disabled={isReassigning}>
                Reassign Task
              </Button>
            </form>
          )}
        </Drawer>
      )}

      {/* Suggest Employee Drawer */}
      {activeSuggestTask && (
        <Drawer
          id="suggest-employee-panel"
          title={
            <>
              Suggested Employees for{' '}
              <span className="text-[#4B5563] font-medium">
                "{activeSuggestTask.title || activeSuggestTask.filename || 'Task'}"
              </span>
            </>
          }
          subtitle="Ranked by semantic skill match, required skill overlap, past similar tasks, and current workload."
          onClose={handleCloseSuggestPanel}
          closeButtonId="close-suggest-panel-btn"
        >
          {assignError && <ErrorBanner id="assign-error-notice">{assignError}</ErrorBanner>}

          {pendingConfirm && (
            <Modal
              id="assign-confirm-box"
              title="Confirm Assignment"
              actions={
                <>
                  <Button
                    id="cancel-assign-button"
                    variant="secondary"
                    size="sm"
                    disabled={isAssigning}
                    onClick={() => setPendingConfirm(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    id="confirm-assign-button"
                    variant="primary"
                    size="sm"
                    loading={isAssigning}
                    onClick={handleConfirmAssign}
                  >
                    {isAssigning ? 'Assigning...' : 'Confirm Assign'}
                  </Button>
                </>
              }
            >
              Confirm assigning{' '}
              <span className="font-semibold text-[var(--ws-text)]">
                "{activeSuggestTask.title || activeSuggestTask.filename || 'this task'}"
              </span>{' '}
              to <span className="font-semibold text-[var(--ws-text)]">{pendingConfirm.employeeName}</span>?
            </Modal>
          )}

          {isSuggesting ? (
            <div id="suggest-loading-state" className="space-y-4" aria-busy="true">
              <p className="text-[15px] leading-[1.5] text-[#4B5563]">
                Analyzing skills, past tasks, and team workload...
              </p>
              <div className="grid grid-cols-1 gap-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="border border-slate-200 rounded-[12px] bg-white p-6 space-y-4">
                    <div className="flex justify-between">
                      <Skeleton className="h-5 w-36" />
                      <Skeleton className="h-5 w-20" />
                    </div>
                    <Skeleton className="h-2 w-full" />
                    <Skeleton className="h-2 w-4/5" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ))}
              </div>
            </div>
          ) : suggestError ? (
            <ErrorBanner id="suggest-error-notice">{suggestError}</ErrorBanner>
          ) : (
            <>
              {skippedCount > 0 && suggestions.length > 0 && (
                <div
                  id="suggest-skipped-notice"
                  className="p-3.5 bg-slate-50 border border-slate-200 text-[14px] leading-[1.5] text-[#4B5563] rounded-[10px]"
                >
                  Note: {skippedCount} team {skippedCount === 1 ? 'member was' : 'members were'} skipped
                  because they have no skills or vector profile yet.
                </div>
              )}

              {suggestions.length === 0 ? (
                <EmptyState
                  id="no-skilled-employees-notice"
                  title="No employees with skills yet"
                  description={
                    skippedCount > 0
                      ? `${skippedCount} team ${skippedCount === 1 ? 'member has' : 'members have'} no skills or vector profile yet. You can still choose another employee manually below.`
                      : 'You can still choose another employee manually below.'
                  }
                />
              ) : (
                <div id="suggestion-cards-grid" className="grid grid-cols-1 gap-4">
                  {suggestions.map((candidate, index) => (
                    <div
                      key={candidate.userId}
                      id={`suggestion-card-${candidate.userId}`}
                      className="border border-slate-200 rounded-[12px] p-6 flex flex-col justify-between bg-white shadow-xs space-y-4 min-w-0"
                    >
                      <div className="space-y-4 min-w-0">
                        {/* Header: Name, Experience, Overall % */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <Avatar name={candidate.name} />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-1.5">
                                <span className="text-[13px] leading-[1.5] font-mono tabular-nums text-[#4B5563] shrink-0">
                                  #{index + 1}
                                </span>
                                <h3 className="text-[16px] leading-[1.5] font-semibold text-[#111827] break-words">
                                  {candidate.name}
                                </h3>
                              </div>
                              <Badge tone="info" className="mt-1 capitalize">
                                {candidate.experienceLevel || 'No level set'}
                              </Badge>
                            </div>
                          </div>
                          <Badge tone="primary" className="font-semibold tabular-nums shrink-0">
                            {toPercent(candidate.finalScore)} match
                          </Badge>
                        </div>

                        {/* 4 Breakdown Bars */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <ProgressBar
                            label="Skills"
                            valueLabel={toPercent(candidate.breakdown.skillSim)}
                            percent={Math.round(candidate.breakdown.skillSim * 100)}
                            tone="primary"
                          />
                          <ProgressBar
                            label="Overlap"
                            valueLabel={toPercent(candidate.breakdown.overlap)}
                            percent={Math.round(candidate.breakdown.overlap * 100)}
                            tone="info"
                          />
                          <ProgressBar
                            label="Experience"
                            valueLabel={toPercent(candidate.breakdown.experience)}
                            percent={Math.round(candidate.breakdown.experience * 100)}
                            tone="success"
                          />
                          <ProgressBar
                            label="Workload"
                            valueLabel={`-${toPercent(candidate.breakdown.workloadPenalty)} (${candidate.activeTasks} active)`}
                            percent={Math.min(100, Math.round((candidate.breakdown.workloadPenalty / 0.3) * 100))}
                            tone="warning"
                          />
                        </div>

                        {/* Matched Skill Chips */}
                        <div className="min-w-0">
                          <p className="text-[13px] leading-[1.5] font-medium text-[#111827] mb-1.5">
                            Matched Skills
                          </p>
                          {candidate.matchedSkills.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {candidate.matchedSkills.map((skill) => (
                                <Badge key={skill} tone="neutral" className="max-w-full whitespace-normal break-words">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[14px] leading-[1.5] text-[#4B5563]">
                              No direct required-skill overlap
                            </span>
                          )}
                        </div>

                        {/* Reasons */}
                        {candidate.reasons.length > 0 && (
                          <div className="min-w-0">
                            <p className="text-[13px] leading-[1.5] font-medium text-[#111827] mb-1.5">
                              Reasons
                            </p>
                            <ul className="text-[14px] leading-[1.5] text-[#4B5563] space-y-1 list-disc pl-5 break-words">
                              {candidate.reasons.map((reason, rIdx) => (
                                <li key={rIdx}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <Button
                        id={`assign-suggestion-btn-${candidate.userId}`}
                        variant="primary"
                        size="sm"
                        disabled={isAssigning}
                        onClick={() => requestAssignConfirm(candidate.userId, candidate.name)}
                        className="w-full"
                      >
                        Assign
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Choose another employee override dropdown */}
              <div className="pt-4 border-t border-slate-200">
                <FormField label="Choose someone else" htmlFor="override-employee-select">
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      id="override-employee-select"
                      value={overrideEmployeeId}
                      onChange={(e) => setOverrideEmployeeId(e.target.value)}
                      className="w-full sm:flex-1 min-w-0"
                    >
                      <option value="">Select a team member...</option>
                      {teamMembers.map((member) => (
                        <option key={member._id} value={member._id}>
                          {member.name} ({member.activeTaskCount}{' '}
                          {member.activeTaskCount === 1 ? 'active task' : 'active tasks'})
                        </option>
                      ))}
                    </Select>
                    <Button
                      id="assign-override-button"
                      variant="secondary"
                      size="md"
                      disabled={!selectedOverrideMember || isAssigning}
                      onClick={() => {
                        if (selectedOverrideMember) {
                          requestAssignConfirm(
                            selectedOverrideMember._id,
                            selectedOverrideMember.name
                          );
                        }
                      }}
                    >
                      Assign
                    </Button>
                  </div>
                </FormField>
              </div>
            </>
          )}
        </Drawer>
      )}
    </div>
  );
};
