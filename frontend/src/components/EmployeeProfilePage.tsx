import React, { useState, useEffect } from 'react';
import { ExperienceLevel, User } from '../types';
import { apiFetch } from '../api/client';
import { useTeams } from '../context/TeamsContext';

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
      <div id="employee-profile-loading" className="max-w-4xl mx-auto py-12 px-4">
        <div className="bg-white border border-gray-200 rounded-lg p-8 flex flex-col items-center justify-center space-y-3">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div id="employee-profile-page" className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 id="employee-profile-title" className="text-xl font-semibold text-gray-900">
          My Profile
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          View your account details, update your skills and experience level, or change your password.
        </p>
      </div>

      {loadError && (
        <div
          id="profile-load-error"
          className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
        >
          {loadError}
        </div>
      )}

      {/* Profile Details & Skills Form */}
      <section
        id="profile-details-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <h2 className="text-base font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-3">
          Profile Information
        </h2>

        {saveSuccess && (
          <div
            id="profile-save-success"
            className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded"
          >
            {saveSuccess}
          </div>
        )}

        {saveError && (
          <div
            id="profile-save-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
          >
            {saveError}
          </div>
        )}

        <form id="profile-update-form" onSubmit={handleSaveProfile} className="space-y-5">
          {/* Read-only fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name-readonly"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Full Name
              </label>
              <input
                id="profile-name-readonly"
                type="text"
                readOnly
                value={profile.name || ''}
                className="w-full px-3 py-2 border border-gray-200 rounded text-sm text-gray-600 bg-gray-50 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email-readonly"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="profile-email-readonly"
                type="email"
                readOnly
                value={profile.email || ''}
                className="w-full px-3 py-2 border border-gray-200 rounded text-sm text-gray-600 font-mono text-xs bg-gray-50 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-team-readonly"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Team
              </label>
              <input
                id="profile-team-readonly"
                type="text"
                readOnly
                value={profile.team ? getTeamName(profile.team) : '—'}
                className="w-full px-3 py-2 border border-gray-200 rounded text-sm text-gray-600 bg-gray-50 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role-readonly"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Role
              </label>
              <input
                id="profile-role-readonly"
                type="text"
                readOnly
                value={profile.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : ''}
                className="w-full px-3 py-2 border border-gray-200 rounded text-sm text-gray-600 bg-gray-50 cursor-not-allowed focus:outline-none"
              />
            </div>
          </div>

          {/* Experience Level */}
          <div>
            <label
              htmlFor="profile-experience-select"
              className="block text-xs font-medium text-gray-700 mb-1"
            >
              Experience Level
            </label>
            <select
              id="profile-experience-select"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full md:w-1/2 px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
            >
              <option value="">Select experience level</option>
              <option value="junior">Junior</option>
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
            </select>
          </div>

          {/* Skills Editor */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="profile-skill-input"
                className="block text-xs font-medium text-gray-700"
              >
                Skills
              </label>
              <span
                id="profile-skills-counter"
                className={`text-xs font-mono ${
                  skills.length >= MAX_SKILLS ? 'text-amber-600 font-medium' : 'text-gray-500'
                }`}
              >
                {skills.length} / {MAX_SKILLS} skills
              </span>
            </div>

            {/* Selected skill chips */}
            <div
              id="profile-selected-skills"
              className="flex flex-wrap gap-2 min-h-[40px] p-2.5 border border-gray-200 rounded bg-gray-50 mb-2"
            >
              {skills.length === 0 ? (
                <span className="text-xs text-gray-400 self-center">
                  No skills selected yet. Add a custom skill below or pick from suggestions.
                </span>
              ) : (
                skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-900 text-white"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="text-gray-300 hover:text-white cursor-pointer leading-none focus:outline-none"
                    >
                      &times;
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Custom skill input */}
            <div className="flex gap-2">
              <input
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
                className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <button
                type="button"
                id="profile-add-skill-button"
                disabled={skills.length >= MAX_SKILLS || !skillInput.trim()}
                onClick={() => addSkill(skillInput)}
                className="px-3 py-2 border border-gray-300 hover:border-gray-400 bg-white text-gray-700 hover:text-gray-900 text-xs font-medium rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Add
              </button>
            </div>

            {skillInputHint && (
              <p id="profile-skill-hint" className="text-xs text-amber-600 mt-1">
                {skillInputHint}
              </p>
            )}

            {/* Suggested skill chips */}
            {suggestions.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-gray-500 mb-1.5">Suggested skills (click to add):</p>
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
                        className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                          isSelected
                            ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-default'
                            : skills.length >= MAX_SKILLS
                              ? 'bg-white text-gray-300 border-gray-200 cursor-not-allowed'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-gray-900 hover:text-gray-900 cursor-pointer'
                        }`}
                      >
                        {isSelected ? `✓ ${suggestion}` : `+ ${suggestion}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              id="profile-save-button"
              type="submit"
              disabled={isSaving}
              className="bg-gray-900 hover:bg-gray-800 text-white font-medium py-2 px-5 rounded text-sm cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password Section */}
      <section
        id="profile-change-password-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <h2 className="text-base font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-3">
          Change Password
        </h2>

        {passwordSuccess && (
          <div
            id="password-change-success"
            className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded"
          >
            {passwordSuccess}
          </div>
        )}

        {passwordError && (
          <div
            id="password-change-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
          >
            {passwordError}
          </div>
        )}

        <form id="change-password-form" onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="current-password-input"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Current Password
              </label>
              <input
                id="current-password-input"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
              />
            </div>

            <div>
              <label
                htmlFor="new-password-input"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                New Password
              </label>
              <input
                id="new-password-input"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password-input"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-password-input"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              id="change-password-submit-button"
              type="submit"
              disabled={isChangingPassword}
              className="bg-gray-900 hover:bg-gray-800 text-white font-medium py-2 px-5 rounded text-sm cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isChangingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
