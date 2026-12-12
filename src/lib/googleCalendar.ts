import type { CalendarAttendee, CalendarEventItem, CalendarListItem } from '../types/workspace';
import { clearAccessToken, getAccessToken } from './firebase';
import { PHT_TIMEZONE } from './timeFormat';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export class CalendarAuthError extends Error {
  constructor(message = 'Google Calendar authorization expired. Please reconnect.') {
    super(message);
    this.name = 'CalendarAuthError';
  }
}

async function calendarFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    throw new CalendarAuthError('Connect Google Calendar to view and manage events.');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${CALENDAR_API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401) {
    clearAccessToken();
    throw new CalendarAuthError('Google Calendar session expired. Reconnect to continue.');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiMsg = json?.error?.message || `Google Calendar request failed (${response.status})`;
    throw new Error(apiMsg);
  }
  return json as T;
}

export async function listCalendars(): Promise<CalendarListItem[]> {
  const data = await calendarFetch<{ items?: CalendarListItem[] }>(
    '/users/me/calendarList?minAccessRole=reader'
  );
  return (data.items || []).sort((a, b) => {
    if (a.primary && !b.primary) return -1;
    if (!a.primary && b.primary) return 1;
    return (a.summary || '').localeCompare(b.summary || '');
  });
}

export async function listCalendarEvents(
  calendarId: string,
  timeMin: string,
  timeMax: string
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '150',
  });
  const encodedCalId = encodeURIComponent(calendarId || 'primary');
  const data = await calendarFetch<{ items?: Omit<CalendarEventItem, 'calendarId'>[] }>(
    `/calendars/${encodedCalId}/events?${params.toString()}`
  );
  return (data.items || [])
    .filter((ev) => ev.status !== 'cancelled')
    .map((ev) => ({
      ...ev,
      calendarId: calendarId || 'primary',
      summary: ev.summary || '(Untitled event)',
    }));
}

export interface CalendarEventInput {
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
  attendees?: CalendarAttendee[];
}

export async function createCalendarEvent(
  calendarId: string,
  input: CalendarEventInput
): Promise<CalendarEventItem> {
  const encodedCalId = encodeURIComponent(calendarId || 'primary');
  const created = await calendarFetch<Omit<CalendarEventItem, 'calendarId'>>(
    `/calendars/${encodedCalId}/events`,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || '',
        location: input.location || '',
        start: { dateTime: input.startIso, timeZone: PHT_TIMEZONE },
        end: { dateTime: input.endIso, timeZone: PHT_TIMEZONE },
        ...(input.attendees && input.attendees.length > 0
          ? {
              attendees: input.attendees.map((a) => ({
                email: a.email,
                ...(a.displayName ? { displayName: a.displayName } : {}),
              })),
            }
          : {}),
      }),
    }
  );
  return {
    ...created,
    calendarId: calendarId || 'primary',
  };
}

export async function updateCalendarEvent(
  calendarId: string,
  eventId: string,
  input: CalendarEventInput
): Promise<CalendarEventItem> {
  const encodedCalId = encodeURIComponent(calendarId || 'primary');
  const encodedEventId = encodeURIComponent(eventId);
  const updated = await calendarFetch<Omit<CalendarEventItem, 'calendarId'>>(
    `/calendars/${encodedCalId}/events/${encodedEventId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || '',
        location: input.location || '',
        start: { dateTime: input.startIso, timeZone: PHT_TIMEZONE },
        end: { dateTime: input.endIso, timeZone: PHT_TIMEZONE },
        ...(input.attendees !== undefined
          ? {
              attendees: input.attendees.map((a) => ({
                email: a.email,
                ...(a.displayName ? { displayName: a.displayName } : {}),
              })),
            }
          : {}),
      }),
    }
  );
  return {
    ...updated,
    calendarId: calendarId || 'primary',
  };
}

export async function deleteCalendarEvent(
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCalId = encodeURIComponent(calendarId || 'primary');
  const encodedEventId = encodeURIComponent(eventId);
  await calendarFetch<void>(`/calendars/${encodedCalId}/events/${encodedEventId}`, {
    method: 'DELETE',
  });
}
