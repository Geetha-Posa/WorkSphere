import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Team, User } from '../types';
import { apiFetch } from '../api/client';

interface TeamsContextValue {
  teams: Team[];
  isLoading: boolean;
  refreshTeams: () => Promise<void>;
  getTeamName: (teamId?: string | { _id?: string; name?: string } | null) => string;
}

const TeamsContext = createContext<TeamsContextValue>({
  teams: [],
  isLoading: false,
  refreshTeams: async () => {},
  getTeamName: (teamId) => (typeof teamId === 'string' ? teamId : teamId?.name || ''),
});

interface TeamsProviderProps {
  currentUser: User | null;
  children: React.ReactNode;
}

export const TeamsProvider: React.FC<TeamsProviderProps> = ({ currentUser, children }) => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshTeams = useCallback(async () => {
    if (!currentUser) {
      setTeams([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiFetch('/api/teams');
      if (response.ok) {
        const data = await response.json();
        setTeams(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    refreshTeams();
  }, [refreshTeams]);

  const teamsById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of teams) {
      if (t._id) {
        map.set(String(t._id), t.name);
      }
    }
    return map;
  }, [teams]);

  const getTeamName = useCallback(
    (teamId?: string | { _id?: string; name?: string } | null): string => {
      if (!teamId) return '';
      if (typeof teamId === 'object') {
        if (teamId.name) return teamId.name;
        if (teamId._id) return teamsById.get(String(teamId._id)) ?? '';
        return '';
      }
      return teamsById.get(String(teamId)) ?? '';
    },
    [teamsById]
  );

  const value = useMemo(
    () => ({ teams, isLoading, refreshTeams, getTeamName }),
    [teams, isLoading, refreshTeams, getTeamName]
  );

  return <TeamsContext.Provider value={value}>{children}</TeamsContext.Provider>;
};

export const useTeams = (): TeamsContextValue => useContext(TeamsContext);
