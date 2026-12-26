import React, { useState, useEffect } from 'react';
import { Task, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';
import { useTeams } from '../context/TeamsContext';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorBanner,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableSkeleton,
  getPriorityBadgeTone,
  getStatusBadgeTone,
} from './ui';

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

  const sortedTasks = [...tasks].sort((a, b) => {
    const aMs = a.deadline ? new Date(a.deadline).getTime() : Infinity;
    const bMs = b.deadline ? new Date(b.deadline).getTime() : Infinity;
    const aVal = Number.isFinite(aMs) ? aMs : Infinity;
    const bVal = Number.isFinite(bMs) ? bMs : Infinity;
    return aVal - bVal;
  });

  return (
    <div id="employee-panel" className="space-y-6">
      <div>
        <h1 id="employee-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
          My Tasks
        </h1>
        <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
          Tasks assigned to {currentUser.name} ({getTeamName(currentUser.team)} team), ordered by deadline.
        </p>
      </div>

      <Card id="employee-tasks-section">
        <CardHeader>
          <CardTitle id="assigned-tasks-heading">Assigned Tasks</CardTitle>
          {!isLoading && !loadError && (
            <Badge id="assigned-tasks-count" tone="neutral" className="font-mono tabular-nums">
              Assigned: {tasks.length}
            </Badge>
          )}
        </CardHeader>

        <CardBody className="space-y-4">
          {loadError && <ErrorBanner id="employee-tasks-error">{loadError}</ErrorBanner>}

          {documentError && (
            <ErrorBanner id="employee-document-error" onDismiss={() => setDocumentError(null)}>
              {documentError}
            </ErrorBanner>
          )}

          {isLoading ? (
            <TableSkeleton id="employee-tasks-loading" rows={4} cols={6} label="Loading your assigned tasks..." />
          ) : sortedTasks.length === 0 && !loadError ? (
            <EmptyState
              id="no-tasks-assigned-notice"
              icon={
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              }
              title="No tasks currently assigned to you"
              description="New tasks assigned by your manager will appear here."
            />
          ) : (
            <TableContainer>
              <Table id="employee-tasks-table">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Title</TableHeaderCell>
                    <TableHeaderCell>Project</TableHeaderCell>
                    <TableHeaderCell>Deadline</TableHeaderCell>
                    <TableHeaderCell>Priority</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell className="text-right">Document</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {sortedTasks.map((task) => {
                    const taskId = task._id || task.id;
                    const overdue = isOverdue(task);
                    const isViewing = viewingTaskId === taskId;

                    return (
                      <TableRow key={taskId} id={`emp-task-row-${taskId}`}>
                        <TableCell className="font-medium text-[var(--ws-text)]">
                          {onOpenTask ? (
                            <button
                              type="button"
                              onClick={() => onOpenTask(taskId)}
                              className="text-left font-medium text-[var(--ws-text)] hover:text-[var(--ws-primary)] hover:underline cursor-pointer transition-colors"
                            >
                              {task.title || task.filename || 'Untitled task'}
                            </button>
                          ) : (
                            task.title || task.filename || 'Untitled task'
                          )}
                        </TableCell>
                        <TableCell className="text-[var(--ws-text-secondary)]">
                          {task.project || '—'}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                overdue
                                  ? 'text-[var(--ws-danger-text)] font-medium'
                                  : 'text-[var(--ws-text-secondary)]'
                              }
                            >
                              {formatDeadline(task.deadline)}
                            </span>
                            {overdue && (
                              <Badge id={`emp-task-overdue-${taskId}`} tone="danger">
                                Overdue
                              </Badge>
                            )}
                          </div>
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
                            {task.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {onOpenTask && (
                              <Button
                                id={`open-task-btn-${taskId}`}
                                variant="primary"
                                size="sm"
                                onClick={() => onOpenTask(taskId)}
                              >
                                {task.status === 'assigned' ? 'Submit work' : 'Details'}
                              </Button>
                            )}
                            <Button
                              id={`view-doc-btn-${taskId}`}
                              variant="secondary"
                              size="sm"
                              disabled={Boolean(viewingTaskId)}
                              onClick={() => handleViewDocument(task)}
                            >
                              {isViewing ? 'Opening...' : 'View document'}
                            </Button>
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
    </div>
  );
};
