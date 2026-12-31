import axios, { AxiosError } from "axios";
import { getStartUp } from "../../utils/tokenStorage";

/**
 * Home tab API: the same endpoints, parameters and form encoding as the iOS app
 * (NearByVC + Helper/Services/Networking.swift).
 */

const withSlash = (u: string) => u.replace(/\/?$/, "/");
export const PHP = withSlash(process.env.REACT_APP_BACKEND_BASE_URL || "https://apis.gosayhelloapp.com/api");
export const PY = withSlash(process.env.REACT_APP_PYTHON_API_BASE_URL || "https://pythonapi.gosayhelloapp.com");

/* ------------------------------------------------------------------ models */

export interface UserStats {
  new_notifications?: number;
  new_recent_count?: number;
  new_wallet_notifications?: number;
  new_waves_count?: number;
}
export interface Interest {
  id: number;
  name: string;
  user_count?: number;
}
export interface School {
  id: number;
  name: string;
}
export interface PersonPreference {
  preference_type_id: number;
  preference_type: string;
}
export interface Person {
  id: number;
  name: string;
  image?: string;
  distance?: number;
  is_business_profile?: number;
  /** -1 / 2 = not connected, 0 = pending, 1 = connected */
  confirmation_status?: number;
  is_connection_requested?: boolean;
  UserPreferences?: PersonPreference[];
  audio_url?: string | null;
  distance_label?: string;
  headline?: string;
  schools_in_common?: School[];
}
export interface PeopleResponse {
  PeoplesNearBy?: Person[];
  nearby_people_total_pages?: number;
  user_stats?: UserStats;
  has_more?: boolean;
  total_capped?: number;
  needs_school?: boolean;
  find_people_disabled?: boolean;
}
export interface MeetIntent {
  id: number;
  key?: string;
  emoji?: string;
  name: string;
  subtitle?: string;
  most_popular?: Interest[];
  a_z?: Interest[];
}
export interface Spotlight {
  id: number;
  first_name?: string;
  last_name?: string;
  picture?: string;
  audio_url?: string | null;
  is_winner_of_month?: boolean;
  winner_month?: number | null;
  winner_year?: number | null;
}
export interface FPCategory {
  id: number;
  name: string;
  interests?: Interest[];
}
export interface FPConfig {
  enabled?: boolean;
  categories?: FPCategory[];
  my_interests?: Interest[];
  my_schools?: School[];
}
export interface GoingUser {
  user_id?: number;
  user_name?: string;
  user_image?: string;
}
export interface HomeEvent {
  id: number;
  event_owner_id?: number;
  name?: string;
  image?: string;
  event_type?: string;
  latitude?: number;
  longitude?: number;
  distance?: number;
  /** "0" = no RSVP yet */
  is_already_saved?: string | number;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  address_1?: string;
  description?: string;
  no_of_users_saved_event?: number;
  guest_rsvp_count?: number;
  is_paid_event?: number;
  is_bingo_enabled?: boolean | number | string;
}
export interface EventCategory {
  event_type_id: number;
  event_type?: string;
  count?: number;
  EventsNearBy?: HomeEvent[];
}
export interface ExternalEvent {
  api_id: string;
  title?: string;
  description?: string;
  start_at?: string;
  end_at?: string;
  timezone?: string;
  start_at_local?: string;
  coordinates?: { latitude?: number; longitude?: number } | null;
  location?: string;
  url?: string;
  cover_url?: string;
  organizer?: string;
  guest_count?: number;
  is_saved?: boolean;
  going_count?: number;
  going_users?: GoingUser[];
}
export interface EventsResponse {
  categories?: EventCategory[];
  available_categories?: EventCategory[];
  external_events?: ExternalEvent[];
  external_city?: string | null;
  user_stats?: UserStats;
}
/** One row of the RSVPs list: our event, or (is_external = 1) an external one. */
export interface RsvpItem extends Partial<ExternalEvent> {
  is_external?: number;
  event_id?: number;
  invitation_id?: number;
  /** 0 = saved, 1 = new invitation, 2 = accepted */
  event_status?: number;
  venue_name?: string;
  event_image?: string;
  event_type?: string;
  event_owner_id?: number;
  event_lat?: number;
  event_long?: number;
  distance?: number;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  address_1?: string;
  description?: string;
  no_of_users_saved_event?: number;
  guest_rsvp_count?: number;
  event_interested_users?: GoingUser[];
  is_bingo_enabled?: boolean | number | string;
}
export interface AISearchResult {
  intent?: string;
  zodiac_sign?: string | null;
  college_name?: string | null;
  hometown_city?: string | null;
  state_name?: string | null;
  country_name?: string | null;
  matched?: Interest[];
}
export interface AIEventsResult {
  keywords?: string[];
  event_type_id?: number | null;
  event_type?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_paid_event?: number | null;
  city?: string | null;
}
export interface AppNotification {
  id: number;
  is_read?: number;
  createdAt?: string;
  message?: {
    title?: string;
    notification_message?: string;
    unique_id?: number;
    notfication_from_user_id?: number;
    price?: number;
    notification_images?: { image?: string }[];
  };
}

export interface WaveRequests {
  count?: number;
  requesters?: { id?: number; name?: string; picture?: string }[];
}

/* ----------------------------------------------------------------- request */

export class HomeApiError extends Error {
  code: number;
  /** the login is no longer valid (iOS: error_code 7002) */
  expired: boolean;
  constructor(message: string, code = 0, expired = false) {
    super(message);
    Object.setPrototypeOf(this, HomeApiError.prototype);
    this.code = code;
    this.expired = expired;
  }
}

export type Params = Record<string, string | number | boolean | null | undefined>;

const clean = (p: Params) => {
  const out = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined && v !== null) out.append(k, String(v));
  });
  return out;
};

const FALLBACK = "Something went wrong. Please try again.";

interface ErrorBody {
  success?: boolean;
  error?: string;
  error_code?: number;
  error_messages?: string[];
  message?: string;
}

export async function call<T>(
  url: string,
  opts: {
    form?: Params;
    json?: object;
    /** text and pictures together (multipart) */
    upload?: FormData;
    query?: Params;
    method?: "PUT" | "DELETE";
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const token = getStartUp()?.access_token;
  try {
    const res = await axios.request<T & ErrorBody>({
      url,
      method: opts.method ?? (opts.form || opts.json || opts.upload ? "POST" : "GET"),
      params: opts.query && clean(opts.query),
      data: opts.upload ?? (opts.form ? clean(opts.form) : opts.json),
      signal: opts.signal,
      timeout: 60000,
      headers: {
        Accept: "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
    const body = res.data;
    // a web page instead of data (server down for maintenance) is an error, not an empty list
    if (!body || typeof body !== "object") throw new HomeApiError(FALLBACK);
    if (body.success === false) {
      throw new HomeApiError(
        body.error_messages?.[0] || body.error || body.message || FALLBACK,
        body.error_code ?? 0,
        body.error_code === 7002
      );
    }
    return body;
  } catch (e) {
    if (e instanceof HomeApiError || axios.isCancel(e)) throw e;
    const err = e as AxiosError<ErrorBody>;
    const body = err.response?.data;
    const status = err.response?.status ?? 0;
    throw new HomeApiError(
      body?.error_messages?.[0] ||
        body?.error ||
        body?.message ||
        (status ? FALLBACK : "Couldn't connect. Please check your connection and try again."),
      body?.error_code ?? status,
      status === 401 || body?.error_code === 7002
    );
  }
}

export const uid = () => getStartUp()?.id ?? 0;

export interface Coords {
  latitude: number;
  longitude: number;
}

/* --------------------------------------------------------------- endpoints */

export const homeApi = {
  people: (c: Coords, page: number, searchType: number, searchTag: string, fp?: Params) =>
    call<PeopleResponse>(`${PY}getnearbyscreendatav4`, {
      form: {
        user_id: uid(),
        ...c,
        nearby_type: 1,
        people_order_by: 0,
        page_no: page,
        skip_profile_check: true,
        ...(searchType === 9
          ? { ...fp, search_type: 9 }
          : searchType !== -1 && { search_type: searchType, search_tag: searchTag }),
      },
    }),

  events: (
    c: Coords,
    f: {
      name?: string;
      paid?: number | null;
      start?: string | null;
      end?: string | null;
      city?: Coords | null;
      keywords?: string[];
    }
  ) => {
    const kw = (f.keywords ?? []).map((k) => k.replace(/,/g, " ").trim()).filter(Boolean);
    return call<EventsResponse>(`${PY}getnearbyscreendatav3`, {
      form: {
        user_id: uid(),
        ...c,
        nearby_type: 3,
        event_type_id: 0,
        page_no: 1,
        is_paid_event: f.paid ?? 2,
        event_name: f.name || undefined,
        start_date: f.start,
        end_date: f.start ? f.end ?? f.start : undefined,
        city_latitude: f.city?.latitude,
        city_longitude: f.city?.longitude,
        keywords: kw.length ? kw.join(",") : undefined,
      },
    });
  },

  spotlights: (c: Coords) =>
    call<{ profiles?: Spotlight[] }>(`${PY}getspotlightprofilev2`, {
      query: { lat: c.latitude, long: c.longitude },
    }),
  /** members with a published Mag story */
  storyMembers: () => call<{ members?: { user_id: number; slug: string }[] }>(`${PY}getstorymembers`),
  discovery: () => call<{ meet_intents?: MeetIntent[] }>(`${PY}getdiscovery`),
  findPeopleConfig: () => call<FPConfig>(`${PY}findpeople/config`),
  refreshArea: (c: Coords) => call<object>(`${PY}findpeople/refresh-area`, { form: { ...c } }),
  universities: (q: string, signal?: AbortSignal) =>
    call<{ universities?: { id: number; institute_name: string }[] }>(`${PY}findpeople/universities`, {
      query: { q },
      signal,
    }),
  aiPeople: (query: string) => call<AISearchResult>(`${PY}aisearchv2`, { form: { query } }),
  aiEvents: (query: string, today: string, categoryIds: number[]) =>
    call<AIEventsResult>(`${PY}aisearchevents`, {
      form: { query, today, category_ids: categoryIds.length ? categoryIds.join(",") : undefined },
    }),

  updateLocation: (c: Coords) => call<object>(`${PHP}updateuserlocation`, { form: { user_id: uid(), ...c } }),
  wave: (id: number) =>
    call<object>(`${PHP}requestforaddconnection`, { form: { user_id: uid(), addressee_user_id: id } }),
  waveBack: (id: number) =>
    call<object>(`${PHP}approveconnectionrequest`, { form: { user_id: uid(), requester_user_id: id } }),

  saveEvent: (id: number) => call<object>(`${PHP}saveinterestedevent`, { form: { user_id: uid(), event_id: id } }),
  unsaveEvent: (id: number) => call<object>(`${PHP}unsaveinterestedevent`, { form: { user_id: uid(), event_id: id } }),
  cityEvents: (city: string) =>
    call<{ events?: ExternalEvent[] }>(`${PY}external/events`, { query: { city, limit: 70 } }),
  toggleExternal: (apiId: string) =>
    call<{ saved?: boolean }>(`${PY}external/events/save`, { json: { external_event_id: apiId } }),
  whosGoing: (event: { id?: number; apiId?: string }) =>
    call<{ UsersList?: (GoingUser & { id?: number; name?: string; image?: string })[] }>(`${PY}eventinterestedusers`, {
      form: { user_id: uid(), event_id: event.id, external_event_id: event.apiId },
    }),

  rsvps: (page: number, sort: string) =>
    call<{ newInvitations?: { total_pages?: number; invitationList?: RsvpItem[] } }>(
      `${PY}event/getinvitationlistv1`,
      { form: { user_id: uid(), page_no: page, invitation_status: 1, include_external: 1, sort } }
    ),
  answerInvitation: (status: 2 | 3, invitationId: number, eventId: number) =>
    call<object>(`${PHP}event/updateinvitation`, {
      form: {
        user_id: uid(),
        invitation_status: status,
        invitation_id: invitationId,
        is_event_owner: 0,
        invited_user_id: 0,
        event_id: eventId,
      },
    }),

  notifications: (page: number) =>
    call<{ total_pages?: number; notifications?: AppNotification[] }>(`${PHP}notification/getall`, {
      form: { user_id: uid(), page_no: page },
    }),
  /** 1 = read, 2 = deleted */
  markNotification: (id: number, status: 1 | 2) =>
    call<object>(`${PHP}notification/updatestatus`, { form: { user_id: uid(), notification_ids: id, status } }),
  waveRequests: () => call<WaveRequests>(`${PY}connection-requests/count`),
};
