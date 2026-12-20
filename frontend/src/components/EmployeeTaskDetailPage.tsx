import React, { useState, useEffect, useCallback } from 'react';
import { Task, TaskHistoryEntry, TaskUserRef, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';

interface EmployeeTaskDetailPageProps {
  taskId: string;
  currentUser: User;
  onBack: () => void;
}

const isValidHttpUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw.trim());
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
};

const getPersonName = (ref?: string | TaskUserRef | null): string | null => {
  if (!ref) return null;
  if (typeof ref === 'object' && ref.name) return ref.name;
  return null;
};

export const EmployeeTaskDetailPage: React.FC<EmployeeTaskDetailPageProps> = ({
  taskId,
  onBack,
}) => {
  const [task, setTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Document viewer state
  const [isOpeningDoc, setIsOpeningDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  // Submit work form state
  const [note, setNote] = useState('');
  const [links, setLinks] = useState<string[]>(['']);
  const [submitValidationError, setSubmitValidationError] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchTask = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}`);
      if (response.status === 401) return;

      if (response.status === 404) {
        setLoadError("Task not found or you don't have access.");
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setLoadError(errData.message || 'Failed to load task details.');
        return;
      }

      const data = await response.json();
      setTask(data);
    } catch (error) {
      setLoadError('Network error while loading task details. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  const handleViewDocument = async () => {
    if (!task || isOpeningDoc) return;
    setIsOpeningDoc(true);
    setDocError(null);
    try {
      await viewTaskDocument(task._id || task.id, task.filename || task.title || 'document');
    } catch (error) {
      setDocError(
        error instanceof Error ? error.message : 'Unable to open document. Please try again.'
      );
    } finally {
      setIsOpeningDoc(false);
    }
  };

  const handleAddLinkRow = () => {
    if (links.length >= 5) return;
    setLinks((prev) => [...prev, '']);
  };

  const handleRemoveLinkRow = (index: number) => {
    if (links.length <= 1) return;
    setLinks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleLinkChange = (index: number, value: string) => {
    setLinks((prev) => prev.map((item, idx) => (idx === index ? value : item)));
    if (submitValidationError) setSubmitValidationError(null);
  };

  const validateSubmitForm = (): { note: string; links: string[] } | null => {
    const trimmedNote = note.trim();
    if (trimmedNote.length < 10 || trimmedNote.length > 1000) {
      setSubmitValidationError('Note must be between 10 and 1000 characters.');
      return null;
    }

    const cleanedLinks: string[] = [];
    const seen = new Set<string>();

    for (const raw of links) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (!isValidHttpUrl(trimmed)) {
        setSubmitValidationError(
          `Invalid URL "${trimmed}". Only valid http:// or https:// URLs are allowed.`
        );
        return null;
      }
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        cleanedLinks.push(trimmed);
      }
    }

    if (cleanedLinks.length < 1) {
      setSubmitValidationError('Please add at least one valid http:// or https:// link.');
      return null;
    }

    if (cleanedLinks.length > 5) {
      setSubmitValidationError('A maximum of 5 links is allowed.');
      return null;
    }

    setSubmitValidationError(null);
    return { note: trimmedNote, links: cleanedLinks };
  };

  const handleRequestSubmitConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    const valid = validateSubmitForm();
    if (valid) {
      setShowConfirmSubmit(true);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!task || isSubmitting) return;
    const valid = validateSubmitForm();
    if (!valid) {
      setShowConfirmSubmit(false);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/submit`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(valid),
      });

      if (response.status === 401) return;

      const data = await response.json().catch(() => ({}));

      if (response.status === 409) {
        setSubmitError(
          data.message || 'This task cannot be submitted in its current status.'
        );
        setShowConfirmSubmit(false);
        await fetchTask();
        return;
      }

      if (!response.ok) {
        setSubmitError(data.message || 'Failed to submit work. Please try again.');
        setShowConfirmSubmit(false);
        return;
      }

      setTask(data);
      setNote('');
      setLinks(['']);
      setShowConfirmSubmit(false);
      setSubmitSuccess('Work submitted and sent for manager review.');
    } catch (error) {
      setSubmitError('Network error while submitting work. Please try again.');
      setShowConfirmSubmit(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isOverdue = (t: Task): boolean => {
    if (!t.deadline || t.status === 'resolved') return false;
    const ms = new Date(t.deadline).getTime();
    return Number.isFinite(ms) && ms < Date.now();
  };

  const formatDate = (iso?: string | null, includeTime = false): string => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString(
        undefined,
        includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }
      );
    } catch {
      return iso;
    }
  };

  const getStatusBadgeClass = (status: string): string => {
    if (status === 'resolved') return 'bg-green-100 text-green-800';
    if (status === 'pending review') return 'bg-amber-100 text-amber-800';
    if (status === 'assigned') return 'bg-blue-50 text-blue-800 border border-blue-200';
    return 'bg-gray-100 text-gray-800';
  };

  const getHistoryLabel = (entry: TaskHistoryEntry): string => {
    switch (entry.action) {
      case 'assigned':
        return 'Assigned';
      case 'submitted':
        return 'Submitted';
      case 'approved':
        return 'Approved';
      case 'reassigned':
        return 'Reassigned';
      default:
        return entry.action;
    }
  };

  if (isLoading) {
    return (
      <div id="task-detail-loading" className="max-w-4xl mx-auto py-12 px-4">
        <div className="bg-white border border-gray-200 rounded-lg p-8 flex flex-col items-center justify-center space-y-3">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading task details...</p>
        </div>
      </div>
    );
  }

  if (loadError || !task) {
    return (
      <div id="task-detail-error" className="max-w-4xl mx-auto py-8 px-4 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-medium text-gray-600 hover:text-gray-900 cursor-pointer"
        >
          &larr; Back to My Tasks
        </button>
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
          {loadError || 'Task not found.'}
        </div>
      </div>
    );
  }

  const overdue = isOverdue(task);
  const historyList = Array.isArray(task.history) ? task.history : [];

  return (
    <div id="employee-task-detail-page" className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      <div>
        <button
          id="back-to-tasks-btn"
          type="button"
          onClick={onBack}
          className="text-xs font-medium text-gray-600 hover:text-gray-900 cursor-pointer mb-3 inline-block"
        >
          &larr; Back to My Tasks
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="task-detail-title" className="text-xl font-semibold text-gray-900">
              {task.title || task.filename || 'Untitled task'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-600">
              <span
                id="task-detail-status-badge"
                className={`inline-block px-2 py-0.5 rounded font-medium capitalize ${getStatusBadgeClass(
                  task.status
                )}`}
              >
                {task.status}
              </span>
              {task.project && (
                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                  Project: {task.project}
                </span>
              )}
              {task.priority && (
                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 capitalize">
                  Priority: {task.priority}
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                Deadline:{' '}
                <span className={overdue ? 'text-red-700 font-semibold' : 'font-medium'}>
                  {formatDate(task.deadline)}
                </span>
              </span>
              {overdue && (
                <span
                  id="task-detail-overdue-badge"
                  className="inline-block px-2 py-0.5 rounded font-medium bg-red-100 text-red-800"
                >
                  Overdue
                </span>
              )}
            </div>
          </div>

          <button
            id="task-detail-view-doc-btn"
            type="button"
            disabled={isOpeningDoc}
            onClick={handleViewDocument}
            className="text-xs font-medium px-3 py-2 rounded border border-gray-300 hover:border-gray-900 bg-white text-gray-800 hover:text-gray-900 cursor-pointer disabled:opacity-50"
          >
            {isOpeningDoc ? 'Opening...' : 'View document'}
          </button>
        </div>
      </div>

      {docError && (
        <div
          id="task-detail-doc-error"
          className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded flex items-center justify-between"
        >
          <span>{docError}</span>
          <button
            type="button"
            onClick={() => setDocError(null)}
            className="text-xs text-red-700 hover:text-red-900 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Reassigned banner if managerNote exists */}
      {task.managerNote && (
        <div
          id="task-reassigned-banner"
          className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900 space-y-1"
        >
          <div className="font-semibold">Reassigned: {task.managerNote}</div>
          <div className="text-xs text-amber-800">
            New deadline: <span className="font-medium">{formatDate(task.deadline)}</span>
          </div>
        </div>
      )}

      {submitSuccess && (
        <div
          id="task-submit-success"
          className="p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded"
        >
          {submitSuccess}
        </div>
      )}

      {submitError && (
        <div
          id="task-submit-error"
          className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
        >
          {submitError}
        </div>
      )}

      {/* Summary if available */}
      {task.summary && (
        <section className="bg-white border border-gray-200 rounded-lg p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Task Summary</h2>
          <p className="text-sm text-gray-700 leading-relaxed">{task.summary}</p>
        </section>
      )}

      {/* Status-driven workflow section */}
      {task.status === 'assigned' && (
        <section
          id="submit-work-section"
          className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-gray-900 border-b border-gray-100 pb-3">
            Submit work
          </h2>

          {submitValidationError && (
            <div
              id="submit-validation-error"
              className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
            >
              {submitValidationError}
            </div>
          )}

          {showConfirmSubmit && (
            <div
              id="submit-confirm-box"
              className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-sm text-amber-900">
                Submit this work for manager review? You will not be able to edit it while pending review.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="cancel-submit-work-btn"
                  disabled={isSubmitting}
                  onClick={() => setShowConfirmSubmit(false)}
                  className="text-xs font-medium px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:text-gray-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="confirm-submit-work-btn"
                  disabled={isSubmitting}
                  onClick={handleConfirmSubmit}
                  className="text-xs font-medium px-4 py-1.5 rounded bg-gray-900 hover:bg-gray-800 text-white cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Confirm Submit'}
                </button>
              </div>
            </div>
          )}

          <form id="submit-work-form" onSubmit={handleRequestSubmitConfirm} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="submission-note-input"
                  className="block text-xs font-medium text-gray-700"
                >
                  Work Note (10–1000 characters)
                </label>
                <span className="text-xs font-mono text-gray-400">
                  {note.trim().length} / 1000
                </span>
              </div>
              <textarea
                id="submission-note-input"
                rows={4}
                required
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (submitValidationError) setSubmitValidationError(null);
                }}
                placeholder="Describe the work you completed, key changes, and how to verify..."
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-gray-700">
                  Deliverable Links (1–5 valid http/https URLs)
                </label>
                {links.length < 5 && (
                  <button
                    type="button"
                    id="add-link-row-btn"
                    onClick={handleAddLinkRow}
                    className="text-xs font-medium text-gray-700 hover:text-gray-900 border border-gray-300 px-2.5 py-1 rounded bg-white cursor-pointer"
                  >
                    + Add link
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {links.map((link, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      id={`submission-link-input-${index}`}
                      type="url"
                      required={index === 0}
                      value={link}
                      onChange={(e) => handleLinkChange(index, e.target.value)}
                      placeholder="https://github.com/org/repo/pull/123"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
                    />
                    {links.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLinkRow(index)}
                        className="text-xs text-red-600 hover:text-red-800 border border-gray-200 hover:border-red-200 px-2.5 py-2 rounded cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <button
                id="submit-work-button"
                type="submit"
                disabled={isSubmitting}
                className="bg-gray-900 hover:bg-gray-800 text-white font-medium py-2 px-5 rounded text-sm cursor-pointer transition-colors disabled:opacity-50"
              >
                Submit
              </button>
            </div>
          </form>
        </section>
      )}

      {task.status === 'pending review' && (
        <section
          id="pending-review-readonly-section"
          className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h2 className="text-base font-semibold text-gray-900">Your Submission</h2>
            <span className="inline-block px-2.5 py-0.5 text-xs rounded font-medium bg-amber-100 text-amber-800">
              Awaiting manager review
            </span>
          </div>

          {task.submission?.submittedAt && (
            <p className="text-xs text-gray-500">
              Submitted on {formatDate(task.submission.submittedAt, true)}
            </p>
          )}

          <div>
            <h3 className="text-xs font-medium text-gray-600 uppercase tracking-wider mb-1">
              Note
            </h3>
            <p className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded p-3">
              {task.submission?.note || '—'}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-medium text-gray-600 uppercase tracking-wider mb-1">
              Links
            </h3>
            {task.submission?.links && task.submission.links.length > 0 ? (
              <ul className="space-y-1.5">
                {task.submission.links.map((url) => (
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
              <span className="text-xs text-gray-400">—</span>
            )}
          </div>
        </section>
      )}

      {task.status === 'resolved' && (
        <section
          id="resolved-approval-section"
          className="bg-white border border-green-200 rounded-lg p-6 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-block px-2.5 py-1 text-xs rounded font-semibold bg-green-100 text-green-800">
                Approved
              </span>
              <span className="text-sm text-gray-700">
                {task.resolvedAt ? `on ${formatDate(task.resolvedAt, true)}` : ''}
              </span>
            </div>
            {typeof task.rating === 'number' && (
              <span className="text-xs font-medium px-2.5 py-1 rounded bg-gray-100 text-gray-800">
                Rating: {task.rating} / 5
              </span>
            )}
          </div>

          {task.submission?.note && (
            <div className="pt-2 border-t border-gray-100 space-y-2">
              <p className="text-xs font-medium text-gray-600">Submitted Note</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{task.submission.note}</p>
              {task.submission.links && task.submission.links.length > 0 && (
                <ul className="space-y-1">
                  {task.submission.links.map((url) => (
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
              )}
            </div>
          )}
        </section>
      )}

      {/* History Timeline */}
      <section
        id="task-history-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <h2 className="text-base font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-3">
          History Timeline
        </h2>

        {historyList.length === 0 ? (
          <p className="text-sm text-gray-500">No history events recorded yet.</p>
        ) : (
          <ol id="task-history-timeline" className="space-y-4 border-l-2 border-gray-200 pl-4 ml-2">
            {historyList.map((entry, idx) => {
              const actorName = getPersonName(entry.by);
              const fromName = getPersonName(entry.fromEmployee);
              const toName = getPersonName(entry.toEmployee);

              return (
                <li key={idx} className="relative">
                  <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-gray-900 border-2 border-white"></span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-gray-900">{getHistoryLabel(entry)}</span>
                    {actorName && <span className="text-gray-600">by {actorName}</span>}
                    <span className="text-gray-400">&middot; {formatDate(entry.at, true)}</span>
                  </div>

                  {(fromName || toName) && (
                    <div className="text-xs text-gray-600 mt-0.5">
                      {fromName && toName && fromName !== toName
                        ? `${fromName} → ${toName}`
                        : toName
                          ? `Assignee: ${toName}`
                          : `From: ${fromName}`}
                    </div>
                  )}

                  {entry.deadline && (
                    <div className="text-xs text-gray-600 mt-0.5">
                      Deadline: {formatDate(entry.deadline)}
                    </div>
                  )}

                  {entry.note && (
                    <p className="text-xs text-gray-700 mt-1 bg-gray-50 border border-gray-200 rounded p-2 whitespace-pre-wrap">
                      {entry.note}
                    </p>
                  )}

                  {entry.links && entry.links.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {entry.links.map((url) => (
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
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};
