'use strict';

const AGE_BASELINE = { young: 22, adult: 35 };

// Which group audiences each age group may see.
const AUDIENCE_MAP = {
  young: ['all', 'young'],
  adult: ['all', 'young', 'adult']
};

function audienceAllowed(user, group) {
  const allowed = AUDIENCE_MAP[user.age_group] || AUDIENCE_MAP.adult;
  if (!allowed.includes(group.audience)) return false;
  const baseline = AGE_BASELINE[user.age_group] || 18;
  return (group.min_age || 0) <= baseline;
}

function safeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    county: row.county,
    ageGroup: row.age_group,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url || '',
    role: row.role,
    isDemo: !!row.is_demo,
    isFounding: !!row.is_founding
  };
}

function displayAuthor(row, isAnonymous) {
  if (isAnonymous) {
    return { id: null, fullName: 'Anonymous Brother', county: '', avatarColor: '#6b7280', anonymous: true, isDemo: false };
  }
  return { ...safeUser(row), anonymous: false };
}

function parseInterests(v) {
  try { return JSON.parse(v || '[]'); } catch { return []; }
}

module.exports = { AGE_BASELINE, AUDIENCE_MAP, audienceAllowed, safeUser, displayAuthor, parseInterests };
