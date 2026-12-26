import React, { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, InputBase, Switch } from "@mui/material";
import { Icon } from "@iconify/react";
import { FPConfig, homeApi, Interest, School } from "../../services/home/homeApi";
import { EMPTY_FP, FPState, MAX_PICKS, picks } from "./findPeople";
import { Btn, Chip, H, noScrollbar, Sheet } from "./homeUi";

const Title = ({ children }: { children: React.ReactNode }) => (
  <Box component="h3" sx={{ m: 0, mt: 3, mb: 1.25, fontSize: 17, fontWeight: 800 }}>
    {children}
  </Box>
);
const Hint = ({ children }: { children: React.ReactNode }) => (
  <Box sx={{ mt: 1, fontSize: 13, color: H.mute, lineHeight: 1.45 }}>{children}</Box>
);

function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <Box role="radiogroup" aria-label={label} sx={{ display: "flex", p: "4px", borderRadius: 999, background: "#2A231E" }}>
      {options.map(([k, t]) => (
        <ButtonBase
          key={k}
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          sx={{ flex: 1, height: 38, borderRadius: 999, fontFamily: H.font, fontWeight: 700, fontSize: 14, color: value === k ? "#fff" : H.mute, background: value === k ? H.orange : "transparent", "&:focus-visible": { outline: "2px solid #fff" } }}
        >
          {t}
        </ButtonBase>
      ))}
    </Box>
  );
}

/** iOS FindPeopleFiltersSheetVC. Nothing changes on the page until "Show people". */
export default function FiltersSheet({ open, onClose, config, state, onApply }: { open: boolean; onClose: () => void; config: FPConfig; state: FPState; onApply: (s: FPState) => void }) {
  const [d, setD] = useState<FPState>(state);
  const [cat, setCat] = useState<number | null>(null);
  const [hint, setHint] = useState("");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<School[]>([]);
  useEffect(() => {
    if (!open) return;
    setD(state);
    setCat(null);
    setHint("");
    setQ("");
    setFound([]);
  }, [open, state]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) {
      setFound([]);
      return;
    }
    const abort = new AbortController();
    const timer = setTimeout(() => {
      homeApi
        .universities(t, abort.signal)
        .then((r) => setFound((r.universities ?? []).slice(0, 6).map((u) => ({ id: u.id, name: u.institute_name }))))
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [q]);

  const categories = useMemo(() => config.categories ?? [], [config]);
  const names = useMemo(() => {
    const m = new Map<number, string>();
    categories.forEach((c) => c.interests?.forEach((i) => m.set(i.id, i.name)));
    config.my_interests?.forEach((i) => m.set(i.id, i.name));
    return m;
  }, [categories, config]);
  const current = categories.find((c) => c.id === cat);
  const list: Interest[] = useMemo(() => {
    if (current) return current.interests ?? [];
    const seen = new Map<number, Interest>();
    categories.forEach((c) => c.interests?.forEach((i) => seen.set(i.id, i)));
    return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [current, categories]);
  const countIn = (id: number) => {
    const c = categories.find((x) => x.id === id);
    return d.categories.includes(id) ? "All" : (c?.interests ?? []).filter((i) => d.interests.includes(i.id)).length || "";
  };
  const full = picks(d) >= MAX_PICKS;
  const limit = () => setHint(`You can pick up to ${MAX_PICKS} interests.`);

  const toggleInterest = (i: Interest) => {
    setHint("");
    if (d.interests.includes(i.id)) return setD({ ...d, interests: d.interests.filter((x) => x !== i.id) });
    // picking one interest of a category that is fully selected narrows it to that interest
    const parent = categories.find((c) => d.categories.includes(c.id) && c.interests?.some((x) => x.id === i.id));
    if (parent) {
      setHint(`Now showing only ${i.name} in ${parent.name}.`);
      return setD({ ...d, categories: d.categories.filter((x) => x !== parent.id), interests: [...d.interests, i.id] });
    }
    if (full) return limit();
    setD({ ...d, interests: [...d.interests, i.id] });
  };
  const toggleCategory = (id: number) => {
    setHint("");
    if (d.categories.includes(id)) return setD({ ...d, categories: d.categories.filter((x) => x !== id) });
    const c = categories.find((x) => x.id === id);
    const inside = new Set((c?.interests ?? []).map((i) => i.id));
    const interests = d.interests.filter((x) => !inside.has(x));
    if (interests.length + d.categories.length >= MAX_PICKS) return limit();
    setHint(`All ${c?.name} selected.`);
    setD({ ...d, interests, categories: [...d.categories, id] });
  };

  const catChip = (id: number | null, name: string, n: number | string) => (
    <Chip key={id ?? "all"} on={cat === id} onClick={() => setCat(id)}>
      {name}
      {!!n && (
        <Box component="span" sx={{ minWidth: 18, height: 18, px: 0.6, boxSizing: "border-box", borderRadius: 999, display: "inline-grid", placeItems: "center", fontSize: 11, fontWeight: 800, background: cat === id ? "rgba(0,0,0,.3)" : H.orange }}>
          {n}
        </Box>
      )}
    </Chip>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      width={640}
      footer={
        <>
          <Btn kind="dark" onClick={() => { setD(EMPTY_FP); setHint(""); setQ(""); }}>Clear all</Btn>
          <Btn onClick={() => { onClose(); onApply(d); }}>Show people</Btn>
        </>
      }
    >
      <Box component="h3" sx={{ m: 0, mb: 1.25, fontSize: 17, fontWeight: 800 }}>Browse every category</Box>
      <Box sx={{ display: "flex", gap: 1, overflowX: { xs: "auto", sm: "visible" }, flexWrap: { sm: "wrap" }, ...noScrollbar }}>
        {catChip(null, "All", picks(d) || "")}
        {categories.map((c) => catChip(c.id, c.name, countIn(c.id)))}
      </Box>

      <Title>{picks(d) ? `Your picks · ${picks(d)} of ${MAX_PICKS}` : `Pick up to ${MAX_PICKS} interests`}</Title>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, minHeight: 34, alignItems: "center" }}>
        {picks(d) === 0 && <Box sx={{ color: H.mute, fontSize: 14 }}>Tap interests below — they'll show here</Box>}
        {d.categories.map((id) => (
          <Chip key={`c${id}`} on endIcon="ph:x-bold" onClick={() => toggleCategory(id)}>
            All {categories.find((c) => c.id === id)?.name}
          </Chip>
        ))}
        {d.interests.map((id) => (
          <Chip key={id} on endIcon="ph:x-bold" onClick={() => setD({ ...d, interests: d.interests.filter((x) => x !== id) })}>
            {names.get(id) ?? "Interest"}
          </Chip>
        ))}
      </Box>
      {hint && <Box role="status" sx={{ mt: 1, fontSize: 13, fontWeight: 600, color: H.orange }}>{hint}</Box>}
      <Box sx={{ mt: 1.75, p: 1.5, borderRadius: 4, background: H.panel, border: `1px solid ${H.line}`, maxHeight: 190, overflowY: "auto", display: "flex", flexWrap: "wrap", gap: 1, scrollbarColor: "#4A3F37 transparent" }}>
        {current && (
          <Chip on={d.categories.includes(current.id)} onClick={() => toggleCategory(current.id)}>All {current.name}</Chip>
        )}
        {list.map((i) => (
          <Chip key={i.id} on={d.interests.includes(i.id)} onClick={() => toggleInterest(i)}>{i.name}</Chip>
        ))}
      </Box>

      <Title>Match</Title>
      <Choice label="Match" value={d.match} options={[["any", "Match any"], ["all", "Match all"]]} onChange={(match) => setD({ ...d, match })} />
      <Hint>
        Any: at least one pick matches. All: every pick matches.
        {d.categories.length > 0 && ` “All ${categories.find((c) => c.id === d.categories[0])?.name}” counts as one — any ${categories.find((c) => c.id === d.categories[0])?.name} interest matches.`}
      </Hint>

      <Title>Alumni of</Title>
      {d.schools.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 1.25 }}>
          {d.schools.map((s) => (
            <Chip key={s.id} on endIcon="ph:x-bold" onClick={() => setD({ ...d, schools: d.schools.filter((x) => x.id !== s.id) })}>{s.name}</Chip>
          ))}
        </Box>
      )}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, height: 46, px: 1.75, borderRadius: 999, background: "#2A231E", border: `1px solid ${H.chipLine}`, "&:focus-within": { borderColor: H.orange } }}>
        <Icon icon="ph:magnifying-glass" width={18} color="#A39C95" />
        <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search universities" inputProps={{ "aria-label": "Search universities" }} sx={{ flex: 1, color: "#fff", fontFamily: H.font, fontSize: 16, "& input": { fontFamily: `${H.font} !important` } }} />
      </Box>
      {found.map((s) => (
        <ButtonBase
          key={s.id}
          onClick={() => {
            if (!d.schools.some((x) => x.id === s.id) && d.schools.length < 10) setD({ ...d, schools: [...d.schools, s] });
            setQ("");
          }}
          sx={{ width: "100%", minHeight: 42, px: 1.75, justifyContent: "flex-start", textAlign: "left", borderRadius: 2, fontFamily: H.font, fontSize: 15, "&:hover": { background: H.panel } }}
        >
          {s.name}
        </ButtonBase>
      ))}

      <Title>Sort</Title>
      <Choice
        label="Sort"
        value={d.sort}
        options={[["common", "Most in common"], ["nearest", "Nearest"]]}
        onChange={(sort) => setD({ ...d, sort, myAlumni: sort === "common" ? false : d.myAlumni })}
      />

      <Box component="label" sx={{ mt: 3, display: "flex", alignItems: "center", gap: 2, cursor: "pointer" }}>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ fontWeight: 800, fontSize: 16 }}>Only new people</Box>
          <Box sx={{ mt: 0.25, fontSize: 13, color: H.mute }}>Hide people you're already connected with or have a request with.</Box>
        </Box>
        <Switch
          checked={d.newPeople}
          onChange={(e) => setD({ ...d, newPeople: e.target.checked })}
          sx={{ "& .Mui-checked": { color: `${H.orange} !important` }, "& .Mui-checked + .MuiSwitch-track": { backgroundColor: `${H.orange} !important` }, "& .MuiSwitch-track": { backgroundColor: "#777" } }}
        />
      </Box>
    </Sheet>
  );
}
