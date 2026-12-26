import React, { useState, useEffect } from 'react';
import { TeamMember, User } from '../types';
import { apiFetch } from '../api/client';
import { useTeams } from '../context/TeamsContext';
import {
  Avatar,
  Badge,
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
} from './ui';

interface ManagerTeamPageProps {
  currentUser: User;
}

export const ManagerTeamPage: React.FC<ManagerTeamPageProps> = ({ currentUser }) => {
  const { getTeamName } = useTeams();
  const teamDisplayName = currentUser.team ? getTeamName(currentUser.team) : '';
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchTeamMembers = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const response = await apiFetch('/api/team/members');

        if (!isMounted) return;

        if (response.status === 401) {
          return;
        }

        if (response.ok) {
          const data = await response.json();
          setMembers(Array.isArray(data) ? data : []);
        } else {
          const errData = await response.json().catch(() => ({}));
          setErrorMessage(errData.message || 'Failed to load team members.');
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage('Network error while loading team members. Please try again.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchTeamMembers();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div id="manager-team-page" className="space-y-6">
      <div>
        <h1 id="manager-team-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
          My Team
        </h1>
        <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
          Employees in the {teamDisplayName || 'assigned'} team, their skills, experience level, and active workload.
        </p>
      </div>

      <Card id="manager-team-section">
        <CardHeader>
          <CardTitle>Team Members ({teamDisplayName || '—'})</CardTitle>
          {!isLoading && !errorMessage && (
            <Badge id="team-members-count" tone="neutral" className="font-mono tabular-nums">
              Employees: {members.length}
            </Badge>
          )}
        </CardHeader>
        <CardBody className="space-y-4">
          {errorMessage && (
            <ErrorBanner id="team-members-error">{errorMessage}</ErrorBanner>
          )}

          {isLoading ? (
            <TableSkeleton id="team-members-loading" rows={4} cols={5} label="Loading team members..." />
          ) : members.length === 0 && !errorMessage ? (
            <EmptyState
              id="no-team-members-notice"
              icon={
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
              title="No employees in your team yet"
              description="Ask an administrator to add employee accounts to this team."
            />
          ) : (
            <TableContainer>
              <Table id="team-members-table">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Member</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Level</TableHeaderCell>
                    <TableHeaderCell>Skills</TableHeaderCell>
                    <TableHeaderCell className="text-right">Active Tasks</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {members.map((member) => {
                    const memberId = member._id || member.id;
                    return (
                      <TableRow key={memberId} id={`team-member-row-${memberId}`}>
                        <TableCell className="font-medium text-[var(--ws-text)] whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={member.name} size="sm" />
                            <span>{member.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[12px] font-mono text-[var(--ws-text-secondary)] whitespace-nowrap">
                          {member.email}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {member.experienceLevel ? (
                            <Badge tone="info" className="capitalize">
                              {member.experienceLevel}
                            </Badge>
                          ) : (
                            <span className="text-[12px] text-[var(--ws-text-muted)]">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {member.skills && member.skills.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {member.skills.map((skill) => (
                                <Badge key={skill} tone="neutral">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[12px] text-[var(--ws-text-muted)]">No skills added</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <Badge tone="primary" className="font-mono tabular-nums">
                            {member.activeTaskCount}
                          </Badge>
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
