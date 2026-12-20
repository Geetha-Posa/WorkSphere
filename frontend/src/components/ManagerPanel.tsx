import React, { useState, useEffect, useCallback } from 'react';
import { EmployeeSuggestion, Task, TeamMember, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';
import { useTeams } from '../context/TeamsContext';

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
    <div id="manager-panel" className="max-w-6xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 id="manager-title" className="text-xl font-semibold text-gray-900">
          Manager Panel
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage and sync team documents from Google Drive ({teamDisplayName} team).
        </p>
      </div>

      {/* Google Drive Files & Tasks Section */}
      <section
        id="synced-drive-files-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-gray-100 pb-4">
          <div>
            <h2 id="synced-files-heading" className="text-base font-semibold text-gray-900">
              Synced Team Drive Files ({teamDisplayName})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Pull files directly from your team's designated Google Drive folder and assign tasks.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              id="sync-now-button"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium py-1.5 px-4 rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSyncing ? 'Syncing Drive...' : 'Sync now'}
            </button>

            <span
              id="synced-files-count"
              className="text-xs text-gray-500 font-mono bg-gray-50 border border-gray-200 px-2.5 py-1 rounded"
            >
              Files: {tasks.length}
            </span>
          </div>
        </div>

        {syncStatus && (
          <div
            id="sync-status-notice"
            className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded flex items-center justify-between"
          >
            <span>{syncStatus}</span>
          </div>
        )}

        {syncError && (
          <div
            id="sync-error-notice"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
          >
            {syncError}
          </div>
        )}

        {assignSuccess && (
          <div
            id="assign-success-notice"
            className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded flex items-center justify-between"
          >
            <span>{assignSuccess}</span>
            <button
              type="button"
              onClick={() => setAssignSuccess(null)}
              className="text-xs text-green-700 hover:text-green-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {documentError && (
          <div
            id="manager-document-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded flex items-center justify-between"
          >
            <span>{documentError}</span>
            <button
              type="button"
              onClick={() => setDocumentError(null)}
              className="text-xs text-red-700 hover:text-red-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {reviewSuccess && (
          <div
            id="manager-review-success"
            className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded flex items-center justify-between"
          >
            <span>{reviewSuccess}</span>
            <button
              type="button"
              onClick={() => setReviewSuccess(null)}
              className="text-xs text-green-700 hover:text-green-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Task Status Filter Tabs */}
        {tasks.length > 0 && (
          <div id="manager-task-filter-tabs" className="flex flex-wrap items-center gap-2 mb-4">
            <button
              type="button"
              id="filter-tab-all"
              onClick={() => setStatusFilter('all')}
              className={`text-xs font-medium px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
              }`}
            >
              All ({tasks.length})
            </button>
            <button
              type="button"
              id="filter-tab-unassigned"
              onClick={() => setStatusFilter('unassigned')}
              className={`text-xs font-medium px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                statusFilter === 'unassigned'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
              }`}
            >
              Unassigned ({unassignedCount})
            </button>
            <button
              type="button"
              id="filter-tab-pending-review"
              onClick={() => setStatusFilter('pending review')}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                statusFilter === 'pending review'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
              }`}
            >
              <span>Pending review</span>
              <span
                id="pending-review-count-badge"
                className={`px-1.5 py-0.2 rounded-full text-xs font-mono ${
                  statusFilter === 'pending review'
                    ? 'bg-amber-400 text-gray-900'
                    : pendingReviewCount > 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-gray-100 text-gray-600'
                }`}
              >
                {pendingReviewCount}
              </span>
            </button>
            <button
              type="button"
              id="filter-tab-resolved"
              onClick={() => setStatusFilter('resolved')}
              className={`text-xs font-medium px-3 py-1.5 rounded border transition-colors cursor-pointer ${
                statusFilter === 'resolved'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
              }`}
            >
              Resolved ({resolvedCount})
            </button>
          </div>
        )}

        {tasks.length === 0 ? (
          <div
            id="no-synced-files-notice"
            className="py-12 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200"
          >
            {isSyncing
              ? 'Fetching files from Google Drive...'
              : 'No Drive files synced yet. Click "Sync now" above to load documents.'}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div
            id="no-filtered-tasks-notice"
            className="py-10 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200"
          >
            No tasks match the "{statusFilter}" filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table id="synced-files-table" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">
                  <th className="py-2.5 px-3">Task / File</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Last Modified</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTasks.map((task) => {
                  const keyId = task._id || task.id || task.driveFileId || '';
                  const displayName = task.title || task.filename || 'Untitled task';
                  const displayDate = task.updatedAt || task.createdAt || '';
                  const isUnassigned = task.status === 'unassigned';
                  const isPendingReview = task.status === 'pending review';
                  const isSummaryReady = task.summaryStatus === 'done';
                  const assigneeName = getAssigneeName(task);
                  const isActiveTask =
                    (activeSuggestTask &&
                      (activeSuggestTask._id || activeSuggestTask.id) === (task._id || task.id)) ||
                    (activeReviewTask &&
                      (activeReviewTask._id || activeReviewTask.id) === (task._id || task.id));

                  return (
                    <tr
                      key={keyId}
                      id={`drive-file-row-${keyId}`}
                      className={isActiveTask ? 'bg-gray-50' : 'hover:bg-gray-50'}
                    >
                      <td className="py-3 px-3">
                        <div className="font-medium text-gray-900 flex items-center gap-2">
                          <svg
                            className="w-4 h-4 text-blue-600 flex-shrink-0"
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
                        {task.title && task.filename && (
                          <div className="text-xs text-gray-400 font-mono pl-6 mt-0.5">
                            {task.filename}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {isUnassigned ? (
                          <span className="inline-block px-2 py-0.5 text-xs rounded font-medium bg-gray-100 text-gray-700 capitalize">
                            unassigned
                          </span>
                        ) : isPendingReview ? (
                          <span className="inline-block px-2 py-0.5 text-xs rounded font-medium bg-amber-100 text-amber-800">
                            Pending review{assigneeName ? ` · ${assigneeName}` : ''}
                          </span>
                        ) : task.status === 'resolved' ? (
                          <span className="inline-block px-2 py-0.5 text-xs rounded font-medium bg-green-100 text-green-800">
                            Resolved{assigneeName ? ` · ${assigneeName}` : ''}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 text-xs rounded font-medium bg-blue-50 text-blue-800 border border-blue-200">
                            {assigneeName ? `Assigned to ${assigneeName}` : task.status}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-xs text-gray-600 whitespace-nowrap">
                        {formatDate(displayDate)}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            id={`manager-view-doc-btn-${keyId}`}
                            disabled={Boolean(viewingTaskId)}
                            onClick={() => handleViewDocument(task)}
                            className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 hover:border-gray-900 bg-white text-gray-800 hover:text-gray-900 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            {viewingTaskId === (task._id || task.id) ? 'Opening...' : 'View document'}
                          </button>
                          {isPendingReview && (
                            <button
                              type="button"
                              id={`review-task-btn-${keyId}`}
                              onClick={() => handleOpenReviewPanel(task)}
                              className="text-xs font-medium px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white cursor-pointer transition-colors"
                            >
                              Review
                            </button>
                          )}
                          {isUnassigned && (
                            <button
                              type="button"
                              id={`suggest-employee-btn-${keyId}`}
                              disabled={!isSummaryReady}
                              title={!isSummaryReady ? 'Summary not ready' : undefined}
                              onClick={() => handleSuggestEmployee(task)}
                              className={`text-xs font-medium px-3 py-1.5 rounded transition-colors ${
                                isSummaryReady
                                  ? 'bg-gray-900 hover:bg-gray-800 text-white cursor-pointer'
                                  : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                              }`}
                            >
                              Suggest employee
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Review Pending Submission Panel */}
      {activeReviewTask && (
        <section
          id="manager-review-panel"
          className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Review Submission:{' '}
                <span className="text-gray-700">
                  "{activeReviewTask.title || activeReviewTask.filename || 'Task'}"
                </span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Submitted by {getAssigneeName(activeReviewTask) || 'employee'}
                {activeReviewTask.submission?.submittedAt
                  ? ` on ${formatDate(activeReviewTask.submission.submittedAt)}`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="review-panel-view-doc-btn"
                disabled={Boolean(viewingTaskId)}
                onClick={() => handleViewDocument(activeReviewTask)}
                className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 hover:border-gray-900 bg-white text-gray-800 hover:text-gray-900 cursor-pointer disabled:opacity-50"
              >
                {viewingTaskId === (activeReviewTask._id || activeReviewTask.id)
                  ? 'Opening...'
                  : 'View document'}
              </button>
              <button
                type="button"
                id="close-review-panel-btn"
                onClick={handleCloseReviewPanel}
                className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 px-3 py-1.5 rounded cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          {reviewError && (
            <div
              id="manager-review-error"
              className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
            >
              {reviewError}
            </div>
          )}

          {/* Employee submission note & links */}
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-medium text-gray-600 uppercase tracking-wider mb-1">
                Employee Note
              </h3>
              <p className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded p-3">
                {activeReviewTask.submission?.note || 'No note provided.'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-gray-600 uppercase tracking-wider mb-1">
                Submitted Links
              </h3>
              {activeReviewTask.submission?.links &&
              activeReviewTask.submission.links.length > 0 ? (
                <ul className="space-y-1.5">
                  {activeReviewTask.submission.links.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono text-blue-700 hover:underline break-all"
                      >
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-xs text-gray-400">No links provided.</span>
              )}
            </div>
          </div>

          {/* Approve confirmation */}
          {confirmApprove && (
            <div
              id="approve-confirm-box"
              className="p-4 bg-green-50 border border-green-200 rounded-lg flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-sm text-green-900">
                Approve this submission and mark the task as resolved
                {approveRating ? ` with a ${approveRating}/5 rating` : ''}?
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isApproving}
                  onClick={() => setConfirmApprove(false)}
                  className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:text-gray-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="confirm-approve-btn"
                  disabled={isApproving}
                  onClick={handleConfirmApprove}
                  className="text-xs font-medium px-4 py-1.5 rounded bg-green-700 hover:bg-green-800 text-white cursor-pointer disabled:opacity-50"
                >
                  {isApproving ? 'Approving...' : 'Confirm Approve'}
                </button>
              </div>
            </div>
          )}

          {/* Approve & Reassign controls */}
          <div className="pt-4 border-t border-gray-100 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="approve-rating-select"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Rating (optional)
                </label>
                <select
                  id="approve-rating-select"
                  value={approveRating}
                  onChange={(e) => setApproveRating(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded text-xs text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
                >
                  <option value="">No rating</option>
                  <option value="1">1 - Needs major work</option>
                  <option value="2">2 - Below expectations</option>
                  <option value="3">3 - Meets expectations</option>
                  <option value="4">4 - Exceeds expectations</option>
                  <option value="5">5 - Outstanding</option>
                </select>
              </div>

              <button
                type="button"
                id="approve-task-btn"
                disabled={isApproving || isReassigning}
                onClick={() => {
                  setReviewError(null);
                  setConfirmReassign(false);
                  setConfirmApprove(true);
                }}
                className="bg-green-700 hover:bg-green-800 text-white text-xs font-medium px-4 py-2 rounded cursor-pointer disabled:opacity-50 transition-colors"
              >
                Approve
              </button>
            </div>

            <button
              type="button"
              id="toggle-reassign-form-btn"
              onClick={() => {
                setConfirmApprove(false);
                setConfirmReassign(false);
                setReviewError(null);
                setShowReassignForm((prev) => !prev);
              }}
              className="text-xs font-medium px-4 py-2 rounded border border-gray-300 hover:border-gray-900 bg-white text-gray-800 hover:text-gray-900 cursor-pointer transition-colors"
            >
              {showReassignForm ? 'Hide Reassign' : 'Reassign'}
            </button>
          </div>

          {/* Reassign form */}
          {showReassignForm && (
            <form
              id="reassign-task-form"
              onSubmit={handleRequestReassignConfirm}
              className="pt-4 border-t border-gray-100 space-y-4 bg-gray-50 p-4 rounded-lg border"
            >
              <h3 className="text-sm font-semibold text-gray-900">Reassign Task</h3>

              {confirmReassign && (
                <div
                  id="reassign-confirm-box"
                  className="p-3 bg-amber-50 border border-amber-200 rounded flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="text-xs text-amber-900">
                    Reassign this task to{' '}
                    <span className="font-semibold">
                      {teamMembers.find((m) => m._id === reassignEmployeeId)?.name || 'selected employee'}
                    </span>{' '}
                    with deadline <span className="font-semibold">{reassignDeadline}</span>?
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isReassigning}
                      onClick={() => setConfirmReassign(false)}
                      className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      id="confirm-reassign-btn"
                      disabled={isReassigning}
                      onClick={handleConfirmReassign}
                      className="text-xs font-medium px-4 py-1.5 rounded bg-gray-900 hover:bg-gray-800 text-white cursor-pointer disabled:opacity-50"
                    >
                      {isReassigning ? 'Reassigning...' : 'Confirm Reassign'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reassign-employee-select"
                    className="block text-xs font-medium text-gray-700 mb-1"
                  >
                    Assign to Employee
                  </label>
                  <select
                    id="reassign-employee-select"
                    required
                    value={reassignEmployeeId}
                    onChange={(e) => setReassignEmployeeId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
                  >
                    <option value="">Select an employee...</option>
                    {teamMembers.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.name} ({member.activeTaskCount} active{' '}
                        {member.activeTaskCount === 1 ? 'task' : 'tasks'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reassign-deadline-input"
                    className="block text-xs font-medium text-gray-700 mb-1"
                  >
                    New Deadline
                  </label>
                  <input
                    id="reassign-deadline-input"
                    type="date"
                    required
                    min={getTomorrowDateInputMin()}
                    value={reassignDeadline}
                    onChange={(e) => setReassignDeadline(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="reassign-note-input"
                    className="block text-xs font-medium text-gray-700"
                  >
                    Manager Note (10–1000 characters)
                  </label>
                  <span className="text-xs font-mono text-gray-400">
                    {reassignNote.trim().length} / 1000
                  </span>
                </div>
                <textarea
                  id="reassign-note-input"
                  rows={3}
                  required
                  value={reassignNote}
                  onChange={(e) => setReassignNote(e.target.value)}
                  placeholder="Explain what needs to be revised or updated..."
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
                />
              </div>

              <button
                type="submit"
                id="submit-reassign-btn"
                disabled={isReassigning}
                className="bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium px-4 py-2 rounded cursor-pointer disabled:opacity-50"
              >
                Reassign Task
              </button>
            </form>
          )}
        </section>
      )}

      {/* Suggest Employee Panel */}
      {activeSuggestTask && (
        <section
          id="suggest-employee-panel"
          className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Suggested Employees for{' '}
                <span className="text-gray-700">
                  "{activeSuggestTask.title || activeSuggestTask.filename || 'Task'}"
                </span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Ranked by semantic skill match, required skill overlap, past similar tasks, and current workload.
              </p>
            </div>
            <button
              type="button"
              id="close-suggest-panel-btn"
              onClick={handleCloseSuggestPanel}
              className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 px-3 py-1.5 rounded cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>

          {assignError && (
            <div
              id="assign-error-notice"
              className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
            >
              {assignError}
            </div>
          )}

          {pendingConfirm && (
            <div
              id="assign-confirm-box"
              className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-sm text-amber-900">
                Confirm assigning{' '}
                <span className="font-semibold">
                  "{activeSuggestTask.title || activeSuggestTask.filename || 'this task'}"
                </span>{' '}
                to <span className="font-semibold">{pendingConfirm.employeeName}</span>?
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="cancel-assign-button"
                  disabled={isAssigning}
                  onClick={() => setPendingConfirm(null)}
                  className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:text-gray-900 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="confirm-assign-button"
                  disabled={isAssigning}
                  onClick={handleConfirmAssign}
                  className="text-xs font-medium px-4 py-1.5 rounded bg-gray-900 hover:bg-gray-800 text-white cursor-pointer disabled:opacity-50"
                >
                  {isAssigning ? 'Assigning...' : 'Confirm Assign'}
                </button>
              </div>
            </div>
          )}

          {isSuggesting ? (
            <div
              id="suggest-loading-state"
              className="py-10 flex flex-col items-center justify-center space-y-3 text-sm text-gray-500"
            >
              <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
              <p>Analyzing skills, past tasks, and team workload...</p>
            </div>
          ) : suggestError ? (
            <div
              id="suggest-error-notice"
              className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
            >
              {suggestError}
            </div>
          ) : (
            <>
              {skippedCount > 0 && suggestions.length > 0 && (
                <div
                  id="suggest-skipped-notice"
                  className="p-2.5 bg-gray-50 border border-gray-200 text-xs text-gray-600 rounded"
                >
                  Note: {skippedCount} team {skippedCount === 1 ? 'member was' : 'members were'} skipped
                  because they have no skills or vector profile yet.
                </div>
              )}

              {suggestions.length === 0 ? (
                <div
                  id="no-skilled-employees-notice"
                  className="p-6 text-center bg-gray-50 border border-dashed border-gray-200 rounded-lg text-sm text-gray-600"
                >
                  No employees with skills yet.
                  {skippedCount > 0 &&
                    ` (${skippedCount} team ${skippedCount === 1 ? 'member has' : 'members have'} no skills or vector profile yet.)`}{' '}
                  You can still choose another employee manually below.
                </div>
              ) : (
                <div
                  id="suggestion-cards-grid"
                  className="grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  {suggestions.map((candidate, index) => (
                    <div
                      key={candidate.userId}
                      id={`suggestion-card-${candidate.userId}`}
                      className="border border-gray-200 rounded-lg p-4 flex flex-col justify-between bg-white space-y-4"
                    >
                      <div className="space-y-3">
                        {/* Header: Name, Experience, Overall % */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono text-gray-400">#{index + 1}</span>
                              <h3 className="text-sm font-semibold text-gray-900">
                                {candidate.name}
                              </h3>
                            </div>
                            <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded font-medium capitalize bg-blue-50 text-blue-800 border border-blue-200">
                              {candidate.experienceLevel || 'No level set'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded bg-gray-900 text-white">
                              {toPercent(candidate.finalScore)} match
                            </span>
                          </div>
                        </div>

                        {/* 4 Breakdown Bars */}
                        <div className="space-y-2 pt-1">
                          <div>
                            <div className="flex justify-between text-xs text-gray-600 mb-0.5">
                              <span>Skills</span>
                              <span className="font-mono">{toPercent(candidate.breakdown.skillSim)}</span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gray-900 rounded-full"
                                style={{ width: toPercent(candidate.breakdown.skillSim) }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs text-gray-600 mb-0.5">
                              <span>Overlap</span>
                              <span className="font-mono">{toPercent(candidate.breakdown.overlap)}</span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: toPercent(candidate.breakdown.overlap) }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs text-gray-600 mb-0.5">
                              <span>Experience</span>
                              <span className="font-mono">{toPercent(candidate.breakdown.experience)}</span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-green-600 rounded-full"
                                style={{ width: toPercent(candidate.breakdown.experience) }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs text-gray-600 mb-0.5">
                              <span>Workload</span>
                              <span className="font-mono">
                                -{toPercent(candidate.breakdown.workloadPenalty)} ({candidate.activeTasks} active)
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-amber-500 rounded-full"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round((candidate.breakdown.workloadPenalty / 0.3) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Matched Skill Chips */}
                        <div>
                          <p className="text-xs font-medium text-gray-700 mb-1">Matched Skills</p>
                          {candidate.matchedSkills.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {candidate.matchedSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="inline-block px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-800 border border-gray-200"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">No direct required-skill overlap</span>
                          )}
                        </div>

                        {/* Reasons */}
                        {candidate.reasons.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-gray-700 mb-1">Reasons</p>
                            <ul className="text-xs text-gray-600 space-y-0.5 list-disc list-inside">
                              {candidate.reasons.map((reason, rIdx) => (
                                <li key={rIdx}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        id={`assign-suggestion-btn-${candidate.userId}`}
                        disabled={isAssigning}
                        onClick={() => requestAssignConfirm(candidate.userId, candidate.name)}
                        className="w-full bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium py-2 px-3 rounded cursor-pointer transition-colors disabled:opacity-50"
                      >
                        Assign
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Choose another employee override dropdown */}
              <div className="pt-4 border-t border-gray-100">
                <label
                  htmlFor="override-employee-select"
                  className="block text-xs font-medium text-gray-700 mb-1.5"
                >
                  Choose another employee
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    id="override-employee-select"
                    value={overrideEmployeeId}
                    onChange={(e) => setOverrideEmployeeId(e.target.value)}
                    className="flex-1 min-w-[240px] px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
                  >
                    <option value="">Select a team member...</option>
                    {teamMembers.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.name} ({member.activeTaskCount}{' '}
                        {member.activeTaskCount === 1 ? 'active task' : 'active tasks'})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    id="assign-override-button"
                    disabled={!selectedOverrideMember || isAssigning}
                    onClick={() => {
                      if (selectedOverrideMember) {
                        requestAssignConfirm(
                          selectedOverrideMember._id,
                          selectedOverrideMember.name
                        );
                      }
                    }}
                    className="bg-white hover:bg-gray-50 text-gray-900 border border-gray-300 hover:border-gray-400 text-xs font-medium py-2 px-4 rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Assign
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
