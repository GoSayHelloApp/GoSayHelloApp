import { call, GoingUser, PHP, PY, uid } from "../home/homeApi";

/**
 * Profile API: the same endpoints, parameters and form encoding as the iOS app
 * (UserProfile/ViewController + Helper/Services/Networking.swift).
 */

/* ------------------------------------------------------------------ models */

export interface ProfilePhoto {
  id: number;
  image?: string;
  number_of_likes?: number;
  is_like?: number;
}
export interface ProfileInfo {
  home_town_city?: string;
  home_town_state?: string;
  home_town_country?: string;
  education_level?: string;
  is_show_education_level?: number;
  SchoolInformation?: { institute_name?: string; start_date?: string; end_date?: string }[];
  WorkPlaceInformation?: { company_name?: string }[];
  AddressInformation?: {
    description?: string;
    address?: string;
    address_lat?: number;
    address_long?: number;
    /** 1 = hidden, 2 = everyone, 3 = connections only */
    address_audience?: number;
    business_type_id?: number;
    school_name?: string;
  } | null;
  WalletInformation?: { address?: string } | null;
}
export interface Profile {
  id?: number;
  first_name?: string;
  last_name?: string;
  profile_image?: string;
  cover_image?: string;
  no_of_post?: number;
  no_of_connection?: number;
  is_business_profile?: number;
  UserPreferences?: { id?: number; preference_name?: string; preference_type?: string }[];
  ListOfImages?: ProfilePhoto[];
  total_pages?: number;
  /** -1 / 2 = not connected, 0 = pending, 1 = connected */
  confirmation_status?: number;
  is_connection_requested?: boolean | number;
  is_user_reported?: number;
  is_block?: number;
  distance?: number;
  personal_website?: string;
  personal_website_2?: string;
  personal_website_3?: string;
  personal_website_4?: string;
  audio_url?: string | null;
  PersonalInformation?: ProfileInfo | null;
}
export interface Song {
  id: number;
  user_id?: number;
  title?: string;
  audio_url?: string;
  cover_image_url?: string;
  is_explicit_content?: number;
  like_count?: number;
  is_liked?: number;
  duration?: string;
  song_owner_name?: string;
}
export interface Playlist {
  id: number;
  name?: string;
  image_url?: string;
  song_count?: number;
  is_private?: number;
}
export interface ProfileEvent {
  event_id: number;
  venue_name?: string;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  event_image?: string;
  no_of_users_saved_event?: number;
  guest_rsvp_count?: number;
  address_1?: string;
  event_lat?: number;
  event_long?: number;
  event_type?: string;
  event_interested_users?: GoingUser[];
  is_already_saved?: string | number;
  event_owner_id?: number;
}
interface EventPage {
  total_pages?: number;
  EventsList?: ProfileEvent[];
}
/** One row of a list of people. */
export interface Member {
  id: number;
  name?: string;
  image?: string;
  distance?: number;
}
interface RawMember {
  user_id?: number;
  connected_user_id?: number;
  user_name?: string;
  name?: string;
  user_image?: string;
  image?: string;
  distance?: number;
}
const members = (l?: RawMember[]): Member[] =>
  (l ?? []).map((u) => ({
    id: u.connected_user_id ?? u.user_id ?? 0,
    name: u.name ?? u.user_name,
    image: u.image ?? u.user_image,
    distance: u.distance,
  }));

interface Answer {
  message?: string;
}
export interface LikeAnswer extends Answer {
  liked?: boolean;
  like_count?: number;
}
export interface PlaylistInput {
  name: string;
  isPrivate: boolean;
  image?: File | null;
  songId?: number;
}
const playlistForm = (p: PlaylistInput) => {
  const f = new FormData();
  f.append("name", p.name);
  f.append("is_private", p.isPrivate ? "1" : "0");
  if (p.songId) f.append("song_id", String(p.songId));
  if (p.image) f.append("playlist_image", p.image);
  return f;
};
const songForm = (id: number) => {
  const f = new FormData();
  f.append("song_id", String(id));
  return f;
};

/* --------------------------------------------------------------- endpoints */

export const profileApi = {
  get: (id: number, page: number) => call<Profile>(`${PHP}getuserprofile`, { form: { user_id: id, page_no: page } }),

  /* connection */
  removeConnection: (id: number) =>
    call<Answer>(`${PHP}deleteuserconnection`, { form: { user_id: uid(), remove_user_id: id } }),
  setBlocked: (id: number, block: boolean) =>
    call<Answer>(`${PHP}privacy/updateuserblockstatus`, {
      form: { user_id: uid(), block_user_id: id, is_block: block ? 1 : 0 },
    }),
  reportReasons: () =>
    call<{ reasons?: { reason_id: number; reason?: string }[] }>(`${PHP}report/getreasons`, {
      form: { user_id: uid(), report_type_id: 1 },
    }),
  report: (id: number, reasonId: number) =>
    call<Answer>(`${PHP}report/specificthing`, {
      form: { user_id: uid(), report_type_id: 1, reported_user_id: id, report_reason_id: reasonId },
    }),

  /* lists of people */
  connections: async (id: number, page: number) => {
    const r = await call<{ total_pages?: number; ConnectedUsers?: RawMember[]; UsersList?: RawMember[] }>(
      `${PHP}getuserconnectionlist`,
      { form: { user_id: id, page_no: page } }
    );
    return { pages: r.total_pages ?? 1, list: members(r.ConnectedUsers), everyone: members(r.UsersList) };
  },
  sameHometown: async (city: string) =>
    members(
      (
        await call<{ SameHometownUsers?: RawMember[] }>(`${PHP}searchspecifichometownusers`, {
          form: { user_id: uid(), home_town: city },
        })
      ).SameHometownUsers
    ),
  sameSchool: async (school: string) =>
    members(
      (
        await call<{ SameInstituteUsers?: RawMember[] }>(`${PHP}searchspecificschoolusers`, {
          form: { user_id: uid(), institute_name: school },
        })
      ).SameInstituteUsers
    ),
  likedBy: async (photoId: number) =>
    members(
      (
        await call<{ UsersReactedOnPost?: RawMember[] }>(`${PHP}postlikebyuserslist`, {
          form: { user_id: uid(), posted_image_id: photoId },
        })
      ).UsersReactedOnPost
    ),

  /* photos */
  likePhoto: (id: number, like: boolean) =>
    call<Answer>(`${PHP}reactiononpost`, { form: { user_id: uid(), posted_image_id: id, is_like: like ? 1 : 0 } }),
  deletePhoto: (id: number) => call<Answer>(`${PHP}deletepost`, { form: { user_id: uid(), post_id: id } }),

  /* events: 1 = my events, 2 = RSVPs, 3 = past */
  events: async (id: number, tab: 1 | 2 | 3, page: number) => {
    const r = await call<{ MyEvents?: EventPage; SavedEvents?: EventPage; PastEvent?: EventPage }>(`${PY}geteventslist`, {
      form: { user_id: id, page_no: page, tab_number: tab },
    });
    const p = tab === 1 ? r.MyEvents : tab === 2 ? r.SavedEvents : r.PastEvent;
    return { pages: p?.total_pages ?? 1, list: p?.EventsList ?? [] };
  },
  deleteEvent: (id: number) => call<Answer>(`${PHP}deleteevent`, { form: { user_id: uid(), event_id: id } }),
  rsvpExport: (id: number) => call<{ users?: { name?: string; email?: string }[] }>(`${PY}events/${id}/rsvp-export`),

  /* music */
  songs: async (id: number) => (await call<{ songs?: Song[] }>(`${PY}songs`, { query: { user_id: id } })).songs ?? [],
  likeSong: (id: number, like: boolean) =>
    call<LikeAnswer>(`${PY}${like ? "like-song" : "dislike-song"}`, { upload: songForm(id) }),
  playlists: async (id: number) =>
    (await call<{ playlists?: Playlist[] }>(`${PY}playlists`, { query: { user_id: id } })).playlists ?? [],
  playlist: (id: number) => call<{ name?: string; list_of_songs?: Song[] }>(`${PY}playlists/${id}`),
  createPlaylist: (p: PlaylistInput) => call<Answer>(`${PY}playlists`, { upload: playlistForm(p) }),
  updatePlaylist: (id: number, p: PlaylistInput) =>
    call<Answer>(`${PY}playlists/${id}`, { upload: playlistForm(p), method: "PUT" }),
  deletePlaylist: (id: number) => call<Answer>(`${PY}playlists/${id}`, { method: "DELETE" }),
  addToPlaylist: (id: number, songId: number) =>
    call<Answer & { added?: boolean }>(`${PY}playlists/${id}/songs`, { upload: songForm(songId) }),
  removeFromPlaylist: (id: number, songId: number) =>
    call<Answer & { removed?: boolean }>(`${PY}playlists/${id}/songs/${songId}`, { method: "DELETE" }),
};
