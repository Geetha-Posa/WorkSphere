import React, { useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { apiFetch } from '../api/client';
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
  EmptyState,
  ErrorBanner,
  FormField,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableSkeleton,
  Toast,
} from './ui';

export const AdminPanel: React.FC = () => {
  // Teams state (cached via TeamsContext from GET /api/teams)
  const { teams, isLoading: teamsLoading, refreshTeams, getTeamName } = useTeams();
  const [teamName, setTeamName] = useState('');
  const [driveFolderId, setDriveFolderId] = useState('');
  const [teamSuccessNotice, setTeamSuccessNotice] = useState('');
  const [teamErrorNotice, setTeamErrorNotice] = useState('');
  const [teamSubmitting, setTeamSubmitting] = useState(false);

  // Users state
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'manager' | 'employee'>('employee');
  const [team, setTeam] = useState('');
  const [userSuccessNotice, setUserSuccessNotice] = useState('');
  const [userErrorNotice, setUserErrorNotice] = useState('');
  const [userSubmitting, setUserSubmitting] = useState(false);

  const fetchUsers = async () => {
    try {
      const response = await apiFetch('/api/users');
      if (response.ok) {
        const data = await response.json();
        const formattedUsers = data.map((u: any) => ({
          id: u._id,
          name: u.name,
          email: u.email,
          role: u.role as UserRole,
          team: u.team,
        }));
        setUsers(formattedUsers);
      }
    } catch (error) {
      console.error('Failed to fetch users', error);
    }
  };

  useEffect(() => {
    fetchUsers();
    refreshTeams();
  }, [refreshTeams]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamSuccessNotice('');
    setTeamErrorNotice('');

    const trimmedFolderId = driveFolderId.trim();

    if (!teamName.trim() || !trimmedFolderId) {
      setTeamErrorNotice('Team name and Drive folder ID are required.');
      return;
    }

    try {
      setTeamSubmitting(true);
      const response = await apiFetch('/api/teams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: teamName,
          driveFolderId: trimmedFolderId,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setTeamSuccessNotice(`Team "${data.name}" created successfully.`);
        setTeamName('');
        setDriveFolderId('');
        await refreshTeams();
      } else {
        setTeamErrorNotice(data.message || 'Failed to create team.');
      }
    } catch (error) {
      setTeamErrorNotice('Network error. Please try again later.');
    } finally {
      setTeamSubmitting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserSuccessNotice('');
    setUserErrorNotice('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedTeam = team.trim();

    if (!trimmedName || !trimmedEmail || !password) {
      setUserErrorNotice('Name, email, and password are required.');
      return;
    }

    if (['manager', 'employee'].includes(role) && !trimmedTeam) {
      setUserErrorNotice('Please select a team.');
      return;
    }

    try {
      setUserSubmitting(true);
      const response = await apiFetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password: password,
          role: role,
          team: trimmedTeam,
        }),
      });


      const data = await response.json();

      if (response.ok) {
        setUsers((prev) => [
          ...prev,
          {
            id: data._id,
            name: data.name,
            email: data.email,
            role: data.role as UserRole,
            team: data.team,
          },
        ]);

        setUserSuccessNotice(`User "${data.name}" created successfully.`);
        setName('');
        setEmail('');
        setPassword('');
        setRole('employee');
        setTeam('');
      } else {
        setUserErrorNotice(data.message || 'Failed to create user.');
      }
    } catch (error) {
      setUserErrorNotice('Network error. Please try again later.');
    } finally {
      setUserSubmitting(false);
    }
  };

  return (
    <div id="admin-panel" className="space-y-6">
      <div>
        <h1 id="admin-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
          Admin Panel
        </h1>
        <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
          Manage teams, user accounts, and organization access.
        </p>
      </div>

      {/* Create New Team Section */}
      <Card id="admin-create-team-section">
        <CardHeader>
          <div>
            <CardTitle id="create-team-heading">Create New Team</CardTitle>
            <CardDescription>
              Link a team name to a shared Google Drive folder ID.
            </CardDescription>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          {teamSuccessNotice && <Toast id="team-success-notice">{teamSuccessNotice}</Toast>}
          {teamErrorNotice && <ErrorBanner id="team-error-notice">{teamErrorNotice}</ErrorBanner>}

          <form id="create-team-form" onSubmit={handleCreateTeam} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Team Name" htmlFor="team-name-input">
                <Input
                  id="team-name-input"
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Design, Mobile, Security"
                />
              </FormField>

              <FormField label="Google Drive Folder ID" htmlFor="team-folder-id-input">
                <Input
                  id="team-folder-id-input"
                  type="text"
                  required
                  value={driveFolderId}
                  onChange={(e) => setDriveFolderId(e.target.value)}
                  placeholder="e.g. 1kOZ_kAxRcwj4LElCBVjIGX-HSDP45ldv"
                  className="font-mono text-[13px]"
                />
              </FormField>
            </div>

            <div className="pt-1">
              <Button id="create-team-submit-button" type="submit" loading={teamSubmitting}>
                {teamSubmitting ? 'Verifying & Adding...' : 'Add Team'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Existing Teams Table */}
      <Card id="admin-teams-list-section">
        <CardHeader>
          <CardTitle id="existing-teams-heading">Existing Teams</CardTitle>
          <Badge id="teams-count-badge" tone="neutral" className="font-mono tabular-nums">
            Total: {teams.length}
          </Badge>
        </CardHeader>
        <CardBody>
          {teamsLoading && teams.length === 0 ? (
            <TableSkeleton rows={3} cols={3} label="Loading teams..." />
          ) : teams.length === 0 ? (
            <EmptyState
              icon={
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              }
              title="No teams found"
              description="Create your first team above to link a Google Drive folder."
            />
          ) : (
            <TableContainer>
              <Table id="teams-table">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Team Name</TableHeaderCell>
                    <TableHeaderCell>Drive Folder ID</TableHeaderCell>
                    <TableHeaderCell>Created</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {teams.map((t) => (
                    <TableRow key={t._id} id={`team-row-${t._id}`}>
                      <TableCell className="font-medium text-[var(--ws-text)] whitespace-nowrap">
                        {t.name}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <code className="inline-block px-2 py-0.5 rounded-[8px] bg-[var(--ws-neutral-bg)] border border-[var(--ws-neutral-border)] text-[var(--ws-text-secondary)] font-mono text-[12px] select-all">
                          {t.driveFolderId || '—'}
                        </code>
                      </TableCell>
                      <TableCell className="text-[var(--ws-text-muted)] text-[12px] tabular-nums whitespace-nowrap">
                        {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {/* Create New User Section */}
      <Card id="admin-create-user-section">
        <CardHeader>
          <div>
            <CardTitle id="create-user-heading">Create New User</CardTitle>
            <CardDescription>
              Provision manager or employee accounts assigned to a team.
            </CardDescription>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          {userSuccessNotice && <Toast id="admin-success-notice">{userSuccessNotice}</Toast>}
          {userErrorNotice && <ErrorBanner id="admin-error-notice">{userErrorNotice}</ErrorBanner>}

          <form id="create-user-form" onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Full Name" htmlFor="user-name-input">
                <Input
                  id="user-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                />
              </FormField>

              <FormField label="Email Address" htmlFor="user-email-input">
                <Input
                  id="user-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. jane@test.com"
                />
              </FormField>

              <FormField label="Password" htmlFor="user-password-input">
                <Input
                  id="user-password-input"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter user password"
                />
              </FormField>

              <FormField label="Role" htmlFor="user-role-select">
                <Select
                  id="user-role-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'manager' | 'employee')}
                >
                  <option value="manager">Manager</option>
                  <option value="employee">Employee</option>
                </Select>
              </FormField>

              {['manager', 'employee'].includes(role) && (
                <FormField
                  label="Team"
                  htmlFor="user-team-select"
                  className="md:col-span-2"
                  hint={
                    teams.length === 0 && !teamsLoading
                      ? 'No teams available. Create a team above before adding users.'
                      : null
                  }
                >
                  <Select
                    id="user-team-select"
                    required
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                  >
                    <option value="">Select a team</option>
                    {teams.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}
            </div>

            <div className="pt-1">
              <Button id="create-user-submit-button" type="submit" loading={userSubmitting}>
                {userSubmitting ? 'Adding...' : 'Add User'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Existing Users Table */}
      <Card id="admin-user-list-section">
        <CardHeader>
          <CardTitle id="existing-users-heading">Existing Users</CardTitle>
          <Badge id="user-count-badge" tone="neutral" className="font-mono tabular-nums">
            Total: {users.length}
          </Badge>
        </CardHeader>
        <CardBody>
          {users.length === 0 ? (
            <EmptyState
              icon={
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
              title="No users found"
              description="Create a manager or employee account above."
            />
          ) : (
            <TableContainer>
              <Table id="users-table">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Role</TableHeaderCell>
                    <TableHeaderCell>Team</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id} id={`user-row-${u.id}`}>
                      <TableCell className="font-medium text-[var(--ws-text)] whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.name} size="sm" />
                          <span>{u.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-[var(--ws-text-secondary)] font-mono text-[12px] whitespace-nowrap">
                        {u.email}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge
                          tone={u.role === 'admin' ? 'primary' : u.role === 'manager' ? 'info' : 'neutral'}
                          className="capitalize"
                        >
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {u.team ? (
                          <Badge tone="neutral">{getTeamName(u.team)}</Badge>
                        ) : (
                          <span className="text-[var(--ws-text-muted)]">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
