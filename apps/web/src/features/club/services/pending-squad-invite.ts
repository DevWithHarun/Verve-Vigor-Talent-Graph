const PENDING_SQUAD_INVITE_KEY = 'tg:pending-squad-invite';
const SQUAD_INVITE_PATH = /^\/join\/squad\/[A-Za-z0-9_-]+$/;

export function getPendingSquadInvitePath() {
  if (typeof window === 'undefined') return null;
  try {
    const path = window.localStorage.getItem(PENDING_SQUAD_INVITE_KEY);
    return path && SQUAD_INVITE_PATH.test(path) ? path : null;
  } catch (error) {
    console.warn('[squad-invite] Could not read the pending invite from browser storage.', error);
    return null;
  }
}

export function rememberPendingSquadInvitePath(path: string) {
  if (typeof window !== 'undefined' && SQUAD_INVITE_PATH.test(path)) {
    try {
      window.localStorage.setItem(PENDING_SQUAD_INVITE_KEY, path);
    } catch (error) {
      console.warn('[squad-invite] Could not save the pending invite to browser storage.', error);
    }
  }
}

export function rememberPendingSquadInviteFromUrl() {
  if (typeof window === 'undefined') return;
  const redirect = new URLSearchParams(window.location.search).get('redirect');
  if (redirect) rememberPendingSquadInvitePath(redirect);
}

export function clearPendingSquadInvitePath() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(PENDING_SQUAD_INVITE_KEY);
    } catch (error) {
      console.warn('[squad-invite] Could not clear the pending invite from browser storage.', error);
    }
  }
}
