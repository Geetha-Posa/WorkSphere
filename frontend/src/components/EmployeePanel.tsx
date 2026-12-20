import React, { useState, useEffect } from 'react';
import { Task, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';
import { useTeams } from '../context/TeamsContext';

interface EmployeePanelProps {
  currentUser: User;
  onOpenTask?: (taskId: string) => void;
}

export const EmployeePanel: React.FC<EmployeePanelProps> = ({ currentUser, onOpenTask }) => {
  const { getTeamName } = useTeams();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchTasks = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const response = await apiFetch('/api/tasks/mine');
        if (!isMounted) return;

        if (response.status === 401) {
          return;
        }

        if (response.ok) {
          const data = await response.json();
          setTasks(Array.isArray(data) ? data : []);
        } else {
          const errData = await response.json().catch(() => ({}));
          setLoadError(errData.message || 'Failed to load your tasks.');
        }
      } catch (error) {
        if (isMounted) {
          setLoadError('Network error while loading your tasks. Please try again.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchTasks();
    return () => {
      isMounted = false;
    };
  }, []);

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

  const isOverdue = (task: Task): boolean => {
    if (!task.deadline || task.status === 'resolved') return false;
    const deadlineMs = new Date(task.deadline).getTime();
    return Number.isFinite(deadlineMs) && deadlineMs < Date.now();
  };

  const formatDeadline = (deadline?: string | null): string => {
    if (!deadline) return '—';
    try {
      return new Date(deadline).toLocaleDateString(undefined, {
        dateStyle: 'medium',
      });
    } catch {
      return deadline;
    }
  };

  const getPriorityBadgeClass = (priority?: string | null): string => {
    if (priority === 'high') {
      return 'bg-red-50 text-red-700 border border-red-200';
    }
    if (priority === 'medium') {
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    }
    if (priority === 'low') {
      return 'bg-gray-100 text-gray-700 border border-gray-200';
    }
    return 'bg-gray-50 text-gray-500 border border-gray-200';
  };

  const getStatusBadgeClass = (status: string): string => {
    if (status === 'resolved') {
      return 'bg-green-100 text-green-800';
    }
    if (status === 'pending review') {
      return 'bg-amber-100 text-amber-800';
    }
    if (status === 'assigned') {
      return 'bg-blue-50 text-blue-800 border border-blue-200';
    }
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div id="employee-panel" className="max-w-6xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 id="employee-title" className="text-xl font-semibold text-gray-900">
          My Tasks
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Tasks assigned to {currentUser.name} ({getTeamName(currentUser.team)} team).
        </p>
      </div>

      <section
        id="employee-tasks-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-3">
          <h2 id="assigned-tasks-heading" className="text-base font-semibold text-gray-900">
            Assigned Tasks
          </h2>
          {!isLoading && !loadError && (
            <span
              id="assigned-tasks-count"
              className="text-xs text-gray-500 font-mono bg-gray-50 border border-gray-200 px-2.5 py-1 rounded"
            >
              Assigned: {tasks.length}
            </span>
          )}
        </div>

        {loadError && (
          <div
            id="employee-tasks-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
          >
            {loadError}
          </div>
        )}

        {documentError && (
          <div
            id="employee-document-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded flex items-center justify-between gap-2"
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

        {isLoading ? (
          <div
            id="employee-tasks-loading"
            className="py-12 flex flex-col items-center justify-center space-y-3 text-sm text-gray-500"
          >
            <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
            <p>Loading your assigned tasks...</p>
          </div>
        ) : tasks.length === 0 && !loadError ? (
          <div
            id="no-tasks-assigned-notice"
            className="py-10 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200"
          >
            No tasks currently assigned to you.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table id="employee-tasks-table" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Project</th>
                  <th className="py-2.5 px-3">Deadline</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Document</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {tasks.map((task) => {
                  const taskId = task._id || task.id;
                  const overdue = isOverdue(task);
                  const isViewing = viewingTaskId === taskId;

                  return (
                    <tr key={taskId} id={`emp-task-row-${taskId}`} className="hover:bg-gray-50">
                      <td className="py-3 px-3 font-medium text-gray-900">
                        {onOpenTask ? (
                          <button
                            type="button"
                            onClick={() => onOpenTask(taskId)}
                            className="text-left font-medium text-gray-900 hover:text-blue-700 hover:underline cursor-pointer"
                          >
                            {task.title || task.filename || 'Untitled task'}
                          </button>
                        ) : (
                          task.title || task.filename || 'Untitled task'
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-700">{task.project || '—'}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className={overdue ? 'text-red-700 font-medium' : 'text-gray-700'}>
                            {formatDeadline(task.deadline)}
                          </span>
                          {overdue && (
                            <span
                              id={`emp-task-overdue-${taskId}`}
                              className="inline-block px-2 py-0.5 text-xs rounded font-medium bg-red-100 text-red-800"
                            >
                              Overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {task.priority ? (
                          <span
                            className={`inline-block px-2 py-0.5 text-xs rounded font-medium capitalize ${getPriorityBadgeClass(
                              task.priority
                            )}`}
                          >
                            {task.priority}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs rounded font-medium capitalize ${getStatusBadgeClass(
                            task.status
                          )}`}
                        >
                          {task.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {onOpenTask && (
                            <button
                              type="button"
                              id={`open-task-btn-${taskId}`}
                              onClick={() => onOpenTask(taskId)}
                              className="text-xs font-medium px-3 py-1.5 rounded bg-gray-900 hover:bg-gray-800 text-white cursor-pointer transition-colors"
                            >
                              {task.status === 'assigned' ? 'Submit work' : 'Details'}
                            </button>
                          )}
                          <button
                            type="button"
                            id={`view-doc-btn-${taskId}`}
                            disabled={Boolean(viewingTaskId)}
                            onClick={() => handleViewDocument(task)}
                            className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 hover:border-gray-900 bg-white text-gray-800 hover:text-gray-900 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            {isViewing ? 'Opening...' : 'View document'}
                          </button>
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
    </div>
  );
};
