import type { School } from "../../services/home/homeApi";

/** Find your people filters, same rules as iOS FPFilterState. */
export const MAX_PICKS = 10;
export interface FPState {
  interests: number[];
  categories: number[];
  match: "any" | "all";
  sort: "common" | "nearest";
  newPeople: boolean;
  schools: School[];
  myAlumni: boolean;
}
export const EMPTY_FP: FPState = {
  interests: [],
  categories: [],
  match: "any",
  sort: "common",
  newPeople: false,
  schools: [],
  myAlumni: false,
};
export const picks = (s: FPState) => s.interests.length + s.categories.length;
/** number on the "Filters (N)" button */
export const activeCount = (s: FPState) =>
  picks(s) +
  s.schools.length +
  (s.myAlumni ? 1 : 0) +
  (s.newPeople ? 1 : 0) +
  (s.match === "all" ? 1 : 0) +
  (s.sort === "nearest" && !s.myAlumni ? 1 : 0);
export const fpParams = (s: FPState, query: string) => ({
  fp_match_mode: s.match,
  fp_sort: s.sort,
  fp_new_people: s.newPeople ? 1 : 0,
  fp_my_alumni: s.myAlumni ? 1 : 0,
  fp_query: query || undefined,
  fp_interest_ids: s.interests.join(",") || undefined,
  fp_category_ids: s.categories.join(",") || undefined,
  fp_institute_ids: s.schools.map((x) => x.id).join(",") || undefined,
});
