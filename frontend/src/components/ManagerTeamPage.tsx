import React, { useState, useEffect } from 'react';
import { TeamMember, User } from '../types';
import { apiFetch } from '../api/client';
import { useTeams } from '../context/TeamsContext';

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
    <div id="manager-team-page" className="max-w-6xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 id="manager-team-title" className="text-xl font-semibold text-gray-900">
          My Team
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Employees in the {teamDisplayName || 'assigned'} team, their skills, experience level, and active workload.
        </p>
      </div>

      <section
        id="manager-team-section"
        className="bg-white border border-gray-200 rounded-lg p-6 shadow-xs"
      >
        <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-3">
          <h2 className="text-base font-semibold text-gray-900">
            Team Members ({teamDisplayName || '—'})
          </h2>
          {!isLoading && !errorMessage && (
            <span
              id="team-members-count"
              className="text-xs text-gray-500 font-mono bg-gray-50 border border-gray-200 px-2.5 py-1 rounded"
            >
              Employees: {members.length}
            </span>
          )}
        </div>

        {errorMessage && (
          <div
            id="team-members-error"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded"
          >
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div
            id="team-members-loading"
            className="py-12 flex flex-col items-center justify-center space-y-3 text-sm text-gray-500"
          >
            <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
            <p>Loading team members...</p>
          </div>
        ) : members.length === 0 && !errorMessage ? (
          <div
            id="no-team-members-notice"
            className="py-12 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200"
          >
            No employees in your team yet
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table id="team-members-table" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Experience Level</th>
                  <th className="py-2.5 px-3">Skills</th>
                  <th className="py-2.5 px-3 text-right">Active Tasks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {members.map((member) => {
                  const memberId = member._id || member.id;
                  return (
                    <tr key={memberId} id={`team-member-row-${memberId}`} className="hover:bg-gray-50">
                      <td className="py-3 px-3 font-medium text-gray-900 whitespace-nowrap">
                        {member.name}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-gray-600 whitespace-nowrap">
                        {member.email}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {member.experienceLevel ? (
                          <span className="inline-block px-2 py-0.5 text-xs rounded font-medium capitalize bg-blue-50 text-blue-800 border border-blue-200">
                            {member.experienceLevel}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {member.skills && member.skills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {member.skills.map((skill) => (
                              <span
                                key={skill}
                                className="inline-block px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-800 border border-gray-200"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">No skills added</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-medium rounded bg-gray-100 text-gray-800 border border-gray-200">
                          {member.activeTaskCount}
                        </span>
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
