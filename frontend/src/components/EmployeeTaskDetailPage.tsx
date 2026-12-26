import React, { useState, useEffect, useCallback } from 'react';
import { Task, TaskHistoryEntry, TaskUserRef, User } from '../types';
import { apiFetch } from '../api/client';
import { viewTaskDocument } from '../utils/documentViewer';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  CardSkeleton,
  ErrorBanner,
  FormField,
  Input,
  Modal,
  Stepper,
  Textarea,
  Toast,
  getPriorityBadgeTone,
  getStatusBadgeTone,
} from './ui';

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
      <div className="max-w-4xl mx-auto py-4 space-y-4">
        <CardSkeleton id="task-detail-loading" label="Loading task details..." />
      </div>
    );
  }

  if (loadError || !task) {
    return (
      <div id="task-detail-error" className="max-w-4xl mx-auto py-4 space-y-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          &larr; Back to My Tasks
        </Button>
        <ErrorBanner>{loadError || 'Task not found.'}</ErrorBanner>
      </div>
    );
  }

  const overdue = isOverdue(task);
  const historyList = Array.isArray(task.history) ? task.history : [];

  return (
    <div id="employee-task-detail-page" className="max-w-4xl mx-auto space-y-6">
      <div>
        <button
          id="back-to-tasks-btn"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)] cursor-pointer mb-3 transition-colors"
        >
          &larr; Back to My Tasks
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="task-detail-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
              {task.title || task.filename || 'Untitled task'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[12px]">
              <Badge
                id="task-detail-status-badge"
                tone={getStatusBadgeTone(task.status)}
                className="capitalize"
              >
                {task.status}
              </Badge>
              {task.project && <Badge tone="neutral">Project: {task.project}</Badge>}
              {task.priority && (
                <Badge tone={getPriorityBadgeTone(task.priority)} className="capitalize">
                  Priority: {task.priority}
                </Badge>
              )}
              <Badge tone="neutral" className="tabular-nums">
                Deadline:{' '}
                <span className={overdue ? 'text-[var(--ws-danger-text)] font-semibold' : 'font-medium'}>
                  {formatDate(task.deadline)}
                </span>
              </Badge>
              {overdue && (
                <Badge id="task-detail-overdue-badge" tone="danger">
                  Overdue
                </Badge>
              )}
            </div>
          </div>

          <Button
            id="task-detail-view-doc-btn"
            variant="secondary"
            size="sm"
            disabled={isOpeningDoc}
            onClick={handleViewDocument}
          >
            {isOpeningDoc ? 'Opening...' : 'View document'}
          </Button>
        </div>
      </div>

      {/* Status Stepper */}
      <Stepper
        currentKey={task.status}
        steps={[
          { key: 'assigned', label: 'Assigned' },
          { key: 'pending review', label: 'Pending review' },
          { key: 'resolved', label: 'Resolved' },
        ]}
      />

      {docError && (
        <ErrorBanner id="task-detail-doc-error" onDismiss={() => setDocError(null)}>
          {docError}
        </ErrorBanner>
      )}

      {/* Reassigned banner if managerNote exists */}
      {task.managerNote && (
        <ErrorBanner id="task-reassigned-banner" tone="warning">
          <div className="font-semibold">Reassigned: {task.managerNote}</div>
          <div className="text-[12px] mt-0.5 tabular-nums">
            New deadline: <span className="font-medium">{formatDate(task.deadline)}</span>
          </div>
        </ErrorBanner>
      )}

      {submitSuccess && <Toast id="task-submit-success">{submitSuccess}</Toast>}

      {submitError && <ErrorBanner id="task-submit-error">{submitError}</ErrorBanner>}

      {/* Summary & Skill Chips */}
      {(task.summary || (task.requiredSkills && task.requiredSkills.length > 0)) && (
        <Card>
          <CardBody className="space-y-4">
            {task.summary && (
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--ws-text)] mb-1.5">Task Summary</h2>
                <p className="text-[14px] text-[var(--ws-text-secondary)] leading-relaxed">{task.summary}</p>
              </div>
            )}
            {task.requiredSkills && task.requiredSkills.length > 0 && (
              <div className={task.summary ? 'pt-3 border-t border-[var(--ws-border-subtle)]' : ''}>
                <h3 className="text-[12px] font-semibold text-[var(--ws-text-muted)] uppercase tracking-wider mb-2">
                  Required Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {task.requiredSkills.map((skill) => (
                    <Badge key={skill} tone="primary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Status-driven workflow section */}
      {task.status === 'assigned' && (
        <Card id="submit-work-section">
          <CardHeader>
            <CardTitle>Submit work</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            {submitValidationError && (
              <ErrorBanner id="submit-validation-error">{submitValidationError}</ErrorBanner>
            )}

            {showConfirmSubmit && (
              <Modal
                id="submit-confirm-box"
                title="Confirm Work Submission"
                actions={
                  <>
                    <Button
                      id="cancel-submit-work-btn"
                      variant="secondary"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => setShowConfirmSubmit(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      id="confirm-submit-work-btn"
                      variant="primary"
                      size="sm"
                      loading={isSubmitting}
                      onClick={handleConfirmSubmit}
                    >
                      {isSubmitting ? 'Submitting...' : 'Confirm Submit'}
                    </Button>
                  </>
                }
              >
                Submit this work for manager review? You will not be able to edit it while pending review.
              </Modal>
            )}

            <form id="submit-work-form" onSubmit={handleRequestSubmitConfirm} className="space-y-4">
              <FormField
                label="Work Note (10–1000 characters)"
                htmlFor="submission-note-input"
                rightMeta={
                  <span className="text-[12px] font-mono tabular-nums text-[var(--ws-text-muted)]">
                    {note.trim().length} / 1000
                  </span>
                }
              >
                <Textarea
                  id="submission-note-input"
                  rows={4}
                  required
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (submitValidationError) setSubmitValidationError(null);
                  }}
                  placeholder="Describe the work you completed, key changes, and how to verify..."
                />
              </FormField>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-medium text-[var(--ws-text-secondary)]">
                    Deliverable Links (1–5 valid http/https URLs)
                  </label>
                  {links.length < 5 && (
                    <Button id="add-link-row-btn" variant="secondary" size="sm" onClick={handleAddLinkRow}>
                      + Add link
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  {links.map((link, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        id={`submission-link-input-${index}`}
                        type="url"
                        required={index === 0}
                        value={link}
                        onChange={(e) => handleLinkChange(index, e.target.value)}
                        placeholder="https://github.com/org/repo/pull/123"
                        className="flex-1 min-w-0 font-mono text-[12px]"
                      />
                      {links.length > 1 && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRemoveLinkRow(index)}
                          className="text-[var(--ws-danger-text)] hover:bg-[var(--ws-danger-bg)] shrink-0"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <Button id="submit-work-button" type="submit" variant="primary" disabled={isSubmitting}>
                  Submit
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {task.status === 'pending review' && (
        <Card id="pending-review-readonly-section">
          <CardHeader>
            <CardTitle>Your Submission</CardTitle>
            <Badge tone="warning">Awaiting manager review</Badge>
          </CardHeader>
          <CardBody className="space-y-4">
            {task.submission?.submittedAt && (
              <p className="text-[12px] text-[var(--ws-text-muted)] tabular-nums">
                Submitted on {formatDate(task.submission.submittedAt, true)}
              </p>
            )}

            <div>
              <h3 className="text-[12px] font-semibold text-[var(--ws-text-muted)] uppercase tracking-wider mb-1.5">
                Note
              </h3>
              <p className="text-[14px] text-[var(--ws-text)] whitespace-pre-wrap bg-[var(--ws-glass-surface-strong)] border border-[var(--ws-border-subtle)] rounded-[10px] p-3.5">
                {task.submission?.note || '—'}
              </p>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold text-[var(--ws-text-muted)] uppercase tracking-wider mb-1.5">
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
                        className="text-[12px] font-mono text-[var(--ws-primary)] hover:underline break-all"
                      >
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-[12px] text-[var(--ws-text-muted)]">—</span>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {task.status === 'resolved' && (
        <Card id="resolved-approval-section" className="border-[var(--ws-success-border)]">
          <CardBody className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone="success">Approved</Badge>
                <span className="text-[14px] text-[var(--ws-text-secondary)] tabular-nums">
                  {task.resolvedAt ? `on ${formatDate(task.resolvedAt, true)}` : ''}
                </span>
              </div>
              {typeof task.rating === 'number' && (
                <Badge tone="neutral" className="tabular-nums">
                  Rating: {task.rating} / 5
                </Badge>
              )}
            </div>

            {task.submission?.note && (
              <div className="pt-3 border-t border-[var(--ws-border-subtle)] space-y-2">
                <p className="text-[12px] font-semibold text-[var(--ws-text-muted)] uppercase tracking-wider">
                  Submitted Note
                </p>
                <p className="text-[14px] text-[var(--ws-text-secondary)] whitespace-pre-wrap">
                  {task.submission.note}
                </p>
                {task.submission.links && task.submission.links.length > 0 && (
                  <ul className="space-y-1">
                    {task.submission.links.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12px] font-mono text-[var(--ws-primary)] hover:underline break-all"
                        >
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* History Timeline */}
      <Card id="task-history-section">
        <CardHeader>
          <CardTitle>History Timeline</CardTitle>
        </CardHeader>
        <CardBody>
          {historyList.length === 0 ? (
            <p className="text-[14px] text-[var(--ws-text-muted)]">No history events recorded yet.</p>
          ) : (
            <ol id="task-history-timeline" className="space-y-4 border-l-2 border-[var(--ws-border-strong)] pl-4 ml-2">
              {historyList.map((entry, idx) => {
                const actorName = getPersonName(entry.by);
                const fromName = getPersonName(entry.fromEmployee);
                const toName = getPersonName(entry.toEmployee);

                return (
                  <li key={idx} className="relative">
                    <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[var(--ws-primary)] border-2 border-white"></span>
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="font-semibold text-[var(--ws-text)]">{getHistoryLabel(entry)}</span>
                      {actorName && <span className="text-[var(--ws-text-secondary)]">by {actorName}</span>}
                      <span className="text-[var(--ws-text-muted)] tabular-nums">
                        &middot; {formatDate(entry.at, true)}
                      </span>
                    </div>

                    {(fromName || toName) && (
                      <div className="text-[12px] text-[var(--ws-text-secondary)] mt-0.5">
                        {fromName && toName && fromName !== toName
                          ? `${fromName} → ${toName}`
                          : toName
                            ? `Assignee: ${toName}`
                            : `From: ${fromName}`}
                      </div>
                    )}

                    {entry.deadline && (
                      <div className="text-[12px] text-[var(--ws-text-secondary)] mt-0.5 tabular-nums">
                        Deadline: {formatDate(entry.deadline)}
                      </div>
                    )}

                    {entry.note && (
                      <p className="text-[12px] text-[var(--ws-text-secondary)] mt-1.5 bg-[var(--ws-glass-surface-strong)] border border-[var(--ws-border-subtle)] rounded-[10px] p-2.5 whitespace-pre-wrap">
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
                              className="text-[12px] font-mono text-[var(--ws-primary)] hover:underline break-all"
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
        </CardBody>
      </Card>
    </div>
  );
};
