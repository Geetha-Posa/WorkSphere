import React, { useState, useEffect } from 'react';
import { ExperienceLevel, User } from '../types';
import { apiFetch } from '../api/client';
import { useTeams } from '../context/TeamsContext';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardSkeleton,
  CardTitle,
  ChipInput,
  ErrorBanner,
  FormField,
  Input,
  Select,
  Toast,
} from './ui';

const MAX_SKILLS = 15;
const MAX_SKILL_LENGTH = 40;

interface EmployeeProfilePageProps {
  currentUser: User;
  onUserUpdate?: (user: User) => void;
}

export const EmployeeProfilePage: React.FC<EmployeeProfilePageProps> = ({
  currentUser,
  onUserUpdate,
}) => {
  const { getTeamName } = useTeams();
  const [profile, setProfile] = useState<User>(currentUser);
  const [skills, setSkills] = useState<string[]>(currentUser.skills || []);
  const [experienceLevel, setExperienceLevel] = useState<string>(
    currentUser.experienceLevel || ''
  );
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [skillInputHint, setSkillInputHint] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [profileRes, suggestionsRes] = await Promise.all([
          apiFetch('/api/users/me'),
          apiFetch('/api/skills/suggestions'),
        ]);

        if (!isMounted) return;

        if (profileRes.status === 401 || suggestionsRes.status === 401) {
          return;
        }

        if (!profileRes.ok) {
          const errData = await profileRes.json().catch(() => ({}));
          setLoadError(errData.message || 'Failed to load profile.');
          return;
        }

        const profileData = await profileRes.json();
        setProfile(profileData);
        setSkills(Array.isArray(profileData.skills) ? profileData.skills : []);
        setExperienceLevel(profileData.experienceLevel || '');

        if (suggestionsRes.ok) {
          const suggData = await suggestionsRes.json();
          setSuggestions(Array.isArray(suggData) ? suggData : []);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError('Network error while loading profile. Please try again.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const addSkill = (raw: string) => {
    setSkillInputHint(null);
    const trimmed = raw.trim();
    if (!trimmed) return;

    if (trimmed.length > MAX_SKILL_LENGTH) {
      setSkillInputHint(`Each skill must be at most ${MAX_SKILL_LENGTH} characters.`);
      return;
    }

    const exists = skills.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setSkillInputHint(`"${trimmed}" is already added.`);
      setSkillInput('');
      return;
    }

    if (skills.length >= MAX_SKILLS) {
      setSkillInputHint(`Maximum of ${MAX_SKILLS} skills reached.`);
      return;
    }

    setSkills((prev) => [...prev, trimmed]);
    setSkillInput('');
  };

  const removeSkill = (skillToRemove: string) => {
    setSkillInputHint(null);
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSkill(skillInput);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(null);
    setSaveError(null);
    setSkillInputHint(null);

    setIsSaving(true);
    try {
      const response = await apiFetch('/api/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          skills,
          experienceLevel: (experienceLevel || null) as ExperienceLevel | null,
        }),
      });

      if (response.status === 401) {
        return;
      }

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setProfile(data);
        setSkills(Array.isArray(data.skills) ? data.skills : []);
        setExperienceLevel(data.experienceLevel || '');
        setSaveSuccess('Profile saved successfully.');
        if (onUserUpdate) {
          onUserUpdate({
            ...currentUser,
            name: data.name ?? currentUser.name,
            email: data.email ?? currentUser.email,
            role: data.role ?? currentUser.role,
            team: data.team ?? currentUser.team,
            skills: data.skills ?? [],
            experienceLevel: data.experienceLevel ?? null,
          });
        }
      } else {
        setSaveError(data.message || 'Failed to save profile.');
      }
    } catch (error) {
      setSaveError('Network error while saving profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSuccess(null);
    setPasswordError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('All password fields are required.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError('New password must differ from your current password.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const response = await apiFetch('/api/users/me/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (response.status === 401) {
        return;
      }

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setPasswordSuccess(data.message || 'Password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPasswordError(data.message || 'Failed to update password.');
      }
    } catch (error) {
      setPasswordError('Network error while updating password. Please try again.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-4">
        <CardSkeleton id="employee-profile-loading" label="Loading your profile..." />
      </div>
    );
  }

  return (
    <div id="employee-profile-page" className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 id="employee-profile-title" className="text-[24px] font-semibold text-[var(--ws-text)] tracking-tight">
          My Profile
        </h1>
        <p className="text-[14px] text-[var(--ws-text-secondary)] mt-1">
          View your account details, update your skills and experience level, or change your password.
        </p>
      </div>

      {loadError && <ErrorBanner id="profile-load-error">{loadError}</ErrorBanner>}

      {/* Read-only Account Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Full Name" htmlFor="profile-name-readonly">
              <Input id="profile-name-readonly" type="text" readOnly value={profile.name || ''} />
            </FormField>

            <FormField label="Email Address" htmlFor="profile-email-readonly">
              <Input
                id="profile-email-readonly"
                type="email"
                readOnly
                value={profile.email || ''}
                className="font-mono text-[13px]"
              />
            </FormField>

            <FormField label="Team" htmlFor="profile-team-readonly">
              <Input
                id="profile-team-readonly"
                type="text"
                readOnly
                value={profile.team ? getTeamName(profile.team) : '—'}
              />
            </FormField>

            <FormField label="Role" htmlFor="profile-role-readonly">
              <Input
                id="profile-role-readonly"
                type="text"
                readOnly
                value={profile.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : ''}
              />
            </FormField>
          </div>
        </CardBody>
      </Card>

      {/* Skills & Experience Card */}
      <Card id="profile-details-section">
        <CardHeader>
          <CardTitle>Skills &amp; Experience</CardTitle>
        </CardHeader>
        <CardBody className="space-y-4">
          {saveSuccess && <Toast id="profile-save-success">{saveSuccess}</Toast>}
          {saveError && <ErrorBanner id="profile-save-error">{saveError}</ErrorBanner>}

          <form id="profile-update-form" onSubmit={handleSaveProfile} className="space-y-5">
            <FormField label="Experience Level" htmlFor="profile-experience-select">
              <Select
                id="profile-experience-select"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="md:w-1/2"
              >
                <option value="">Select experience level</option>
                <option value="junior">Junior</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
              </Select>
            </FormField>

            <ChipInput
              label="Skills"
              htmlFor="profile-skill-input"
              counterId="profile-skills-counter"
              counterText={`${skills.length} / ${MAX_SKILLS} skills`}
              counterWarning={skills.length >= MAX_SKILLS}
              chipsBoxId="profile-selected-skills"
              chips={skills}
              emptyText="No skills selected yet. Add a custom skill below or pick from suggestions."
              onRemoveChip={removeSkill}
              inputNode={
                <Input
                  id="profile-skill-input"
                  type="text"
                  value={skillInput}
                  maxLength={MAX_SKILL_LENGTH}
                  disabled={skills.length >= MAX_SKILLS}
                  onChange={(e) => {
                    setSkillInput(e.target.value);
                    if (skillInputHint) setSkillInputHint(null);
                  }}
                  onKeyDown={handleSkillKeyDown}
                  placeholder={
                    skills.length >= MAX_SKILLS
                      ? `Maximum of ${MAX_SKILLS} skills reached`
                      : 'Type a custom skill and press Enter...'
                  }
                  className="flex-1 min-w-0"
                />
              }
              addButtonNode={
                <Button
                  id="profile-add-skill-button"
                  variant="secondary"
                  size="sm"
                  disabled={skills.length >= MAX_SKILLS || !skillInput.trim()}
                  onClick={() => addSkill(skillInput)}
                  className="shrink-0"
                >
                  Add
                </Button>
              }
              hintNode={
                skillInputHint ? (
                  <p id="profile-skill-hint" className="text-[12px] text-[var(--ws-warning-text)] mt-1.5">
                    {skillInputHint}
                  </p>
                ) : null
              }
              suggestionsNode={
                suggestions.length > 0 ? (
                  <div className="mt-3.5">
                    <p className="text-[12px] text-[var(--ws-text-muted)] mb-2">
                      Suggested skills (click to add):
                    </p>
                    <div id="profile-skill-suggestions" className="flex flex-wrap gap-1.5">
                      {suggestions.map((suggestion) => {
                        const isSelected = skills.some(
                          (s) => s.toLowerCase() === suggestion.toLowerCase()
                        );
                        const isDisabled = isSelected || skills.length >= MAX_SKILLS;
                        return (
                          <button
                            key={suggestion}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => addSkill(suggestion)}
                            className={`px-2.5 py-1 rounded-[999px] text-[12px] border transition-colors ${
                              isSelected
                                ? 'bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border-[var(--ws-primary-border)] cursor-default'
                                : skills.length >= MAX_SKILLS
                                  ? 'bg-white/50 text-[var(--ws-text-muted)]/60 border-[var(--ws-border-subtle)] cursor-not-allowed'
                                  : 'bg-white/75 text-[var(--ws-text-secondary)] border-[var(--ws-border-strong)] hover:bg-white hover:border-[var(--ws-primary)] hover:text-[var(--ws-primary)] cursor-pointer'
                            }`}
                          >
                            {isSelected ? `✓ ${suggestion}` : `+ ${suggestion}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null
              }
            />

            <div className="pt-1">
              <Button id="profile-save-button" type="submit" loading={isSaving}>
                {isSaving ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Change Password Card */}
      <Card id="profile-change-password-section">
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardBody className="space-y-4">
          {passwordSuccess && <Toast id="password-change-success">{passwordSuccess}</Toast>}
          {passwordError && <ErrorBanner id="password-change-error">{passwordError}</ErrorBanner>}

          <form id="change-password-form" onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField label="Current Password" htmlFor="current-password-input">
                <Input
                  id="current-password-input"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                />
              </FormField>

              <FormField label="New Password" htmlFor="new-password-input">
                <Input
                  id="new-password-input"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </FormField>

              <FormField label="Confirm New Password" htmlFor="confirm-password-input">
                <Input
                  id="confirm-password-input"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </FormField>
            </div>

            <div className="pt-1">
              <Button id="change-password-submit-button" type="submit" loading={isChangingPassword}>
                {isChangingPassword ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
};
