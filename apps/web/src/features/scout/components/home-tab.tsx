'use client';

import { useMemo } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BellRing, GitPullRequestArrow, MessageSquare, Search } from 'lucide-react';
import type { AthleteProfile, SavedSearch, ScoutConnection, ScoutProfile, SearchFilters } from '@/shared/types';
import Image from '@/shared/ui/image';
import { filterAndSort } from '@/features/scout/components/search-tab';

interface Props {
  scoutProfile: ScoutProfile;
  connections: ScoutConnection[] | null;
  allAthletes: AthleteProfile[] | null;
  savedSearches: SavedSearch[] | null;
  onOpenSearch: () => void;
  onOpenPipeline: () => void;
  onOpenMessages: () => void;
  onRunSavedSearch: (filters: SearchFilters) => void;
}

function initials(athlete: AthleteProfile) {
  return `${athlete.firstName?.[0] ?? ''}${athlete.lastName?.[0] ?? ''}`.toUpperCase();
}

function formatLocation(athlete: AthleteProfile) {
  return athlete.country || athlete.county || athlete.nationality || 'Location unavailable';
}

export function ScoutHomeTab({
  scoutProfile,
  connections,
  allAthletes,
  savedSearches,
  onOpenSearch,
  onOpenPipeline,
  onOpenMessages,
  onRunSavedSearch,
}: Props) {
  const pending = useMemo(() => (
    [...(connections ?? [])]
      .filter(connection => connection.status === 'pending')
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  ), [connections]);

  const accepted = useMemo(() => (
    (connections ?? []).filter(connection => connection.status === 'accepted')
  ), [connections]);

  const inPipeline = accepted.filter(connection =>
    connection.recruitment_stage !== 'signed' && connection.recruitment_stage !== 'rejected'
  ).length;

  const latestSavedSearch = useMemo(() => (
    [...(savedSearches ?? [])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null
  ), [savedSearches]);

  const savedMatches = useMemo(() => (
    latestSavedSearch && allAthletes
      ? filterAndSort(allAthletes, '', latestSavedSearch.filters).slice(0, 3)
      : []
  ), [allAthletes, latestSavedSearch]);

  const athleteById = useMemo(() => (
    new Map((allAthletes ?? []).map(athlete => [athlete.uid, athlete]))
  ), [allAthletes]);

  const scoutType = scoutProfile.entityType === 'individual' ? 'Independent scout' : 'Organization';
  const pendingCount = connections === null ? '—' : pending.length;
  const pipelineCount = connections === null ? '—' : inPipeline;
  const conversationCount = connections === null ? '—' : accepted.length;
  const savedSearchCount = savedSearches === null ? '—' : savedSearches.length;

  return (
    <div className="scout-home">
      <section className="scout-home-hero">
        <p className="scout-home-eyebrow">Scout console · {scoutType}</p>
        <div className="scout-home-identity">
          {scoutProfile.photoUrl ? (
            <Image
              src={scoutProfile.photoUrl}
              alt=""
              width={56}
              height={56}
              className="scout-home-avatar-image"
            />
          ) : (
            <div className="scout-home-avatar" aria-hidden="true">
              {scoutProfile.name.split(/\s+/).map(part => part[0] ?? '').slice(0, 2).join('').toUpperCase()}
            </div>
          )}
          <h2>{scoutProfile.name}</h2>
        </div>

        <div className="scout-home-metrics">
          <button type="button" className="scout-home-metric" onClick={onOpenMessages}>
            <span>Awaiting reply</span>
            <strong>{pendingCount}</strong>
            <span>athletes</span>
          </button>
          <button type="button" className="scout-home-metric" onClick={onOpenPipeline}>
            <span>In pipeline</span>
            <strong>{pipelineCount}</strong>
            <span>athletes</span>
          </button>
          <button type="button" className="scout-home-metric" onClick={onOpenMessages}>
            <span>Conversations</span>
            <strong>{conversationCount}</strong>
            <span>{connections === null ? 'loading' : `${inPipeline} active`}</span>
          </button>
          <button type="button" className="scout-home-metric" onClick={onOpenSearch}>
            <span>Search alerts</span>
            <strong>{savedSearchCount}</strong>
            <span>{savedSearches?.length ? 'saved' : 'none saved yet'}</span>
          </button>
        </div>

        <button type="button" className="scout-home-primary-action" onClick={onOpenMessages}>
          <span>Follow up on {pendingCount} pending replies</span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </section>

      <section className="scout-home-section">
        <h2 className="scout-home-section-title">
          Needs your attention
          {pending.length > 0 && <span className="scout-home-badge">NEW</span>}
        </h2>
        {connections === null ? (
          <div className="scout-home-card scout-home-muted">Loading connection requests…</div>
        ) : pending.length === 0 ? (
          <div className="scout-home-card scout-home-muted">You’re all caught up.</div>
        ) : (
          pending.slice(0, 3).map(connection => {
            const athlete = athleteById.get(connection.athleteId);
            return (
              <div className="scout-home-card scout-home-person" key={connection.id}>
                {athlete?.photoUrl ? (
                  <Image src={athlete.photoUrl} alt="" width={44} height={44} className="scout-home-person-image" />
                ) : (
                  <div className="scout-home-person-avatar">
                    {athlete ? initials(athlete) : '??'}
                  </div>
                )}
                <div className="scout-home-person-info">
                  <strong>{athlete ? `${athlete.firstName} ${athlete.lastName}` : 'Athlete'}</strong>
                  <span>
                    {athlete
                      ? `${athlete.position || 'Player'} · awaiting response`
                      : 'Connection request · awaiting response'}
                  </span>
                </div>
                {athlete ? (
                  <Link className="scout-home-secondary-action" href={`/${athlete.username}`}>
                    Review
                  </Link>
                ) : (
                  <button type="button" className="scout-home-secondary-action" onClick={onOpenMessages}>
                    Inbox
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>

      <section className="scout-home-section">
        <h2 className="scout-home-section-title">
          Saved search matches
          <span className="scout-home-badge">LIVE</span>
        </h2>
        {savedSearches === null || allAthletes === null ? (
          <div className="scout-home-card scout-home-muted">Loading saved search matches…</div>
        ) : !latestSavedSearch ? (
          <div className="scout-home-card scout-home-empty">
            <p>No saved searches yet. Save one to see matching athletes here.</p>
            <button type="button" className="scout-home-text-action" onClick={onOpenSearch}>
              Create a search <Search size={15} aria-hidden="true" />
            </button>
          </div>
        ) : savedMatches.length === 0 ? (
          <div className="scout-home-card scout-home-empty">
            <p>No current matches for “{latestSavedSearch.name}”.</p>
            <button
              type="button"
              className="scout-home-text-action"
              onClick={() => onRunSavedSearch(latestSavedSearch.filters)}
            >
              Open saved search <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <p className="scout-home-subtitle">Matches for {latestSavedSearch.name}</p>
            {savedMatches.map(athlete => (
              <Link
                href={`/${athlete.username}`}
                className="scout-home-card scout-home-person scout-home-match"
                key={athlete.uid}
              >
                {athlete.photoUrl ? (
                  <Image src={athlete.photoUrl} alt="" width={44} height={44} className="scout-home-person-image" />
                ) : (
                  <div className="scout-home-person-avatar">{initials(athlete)}</div>
                )}
                <div className="scout-home-person-info">
                  <strong>{athlete.firstName} {athlete.lastName}</strong>
                  <span>{athlete.position || 'Player'} · {athlete.age} · {formatLocation(athlete)}</span>
                </div>
                {athlete.compositeScoutingIndex != null && (
                  <span className="scout-home-score">{Math.round(athlete.compositeScoutingIndex)}</span>
                )}
              </Link>
            ))}
            <button
              type="button"
              className="scout-home-text-action"
              onClick={() => onRunSavedSearch(latestSavedSearch.filters)}
            >
              View all matches <ArrowRight size={15} aria-hidden="true" />
            </button>
          </>
        )}
      </section>

      <div className="scout-home-quick-links">
        <button type="button" onClick={onOpenPipeline}>
          <GitPullRequestArrow size={16} aria-hidden="true" /> Pipeline
        </button>
        <button type="button" onClick={onOpenMessages}>
          <MessageSquare size={16} aria-hidden="true" /> Messages
        </button>
        <button type="button" onClick={onOpenSearch}>
          <BellRing size={16} aria-hidden="true" /> Search alerts
        </button>
      </div>
    </div>
  );
}
