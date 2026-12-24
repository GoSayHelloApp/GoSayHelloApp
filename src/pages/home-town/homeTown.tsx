import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress, ClickAwayListener, Fade } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppSelector } from "../../redux/store";
import {
  useGetStatesByCountryMutation,
  useGetCitiesByStateMutation,
  useSaveUserPersonalInformationMutation,
  useGetAccountSettingInformationMutation,
} from "../../services/appconfiguration/configApi";
import { Country } from "../../models/responseModels/appConfig";
import { State, City } from "../../models/responseModels/location";
import { userSelector } from "../../services/auth/authSelectors";
import {
  ARROW,
  ORANGE,
  OnboardingCTA,
  OnboardingHeader,
  fieldSx,
  useOnboardingAlert,
} from "../../components/onboarding/OnboardingKit";
import { listTokens as tokens } from "../events/listTokens";
import { withAlpha } from "../events/invitation/useColorExtraction";

const C = tokens.color;
const GENERIC_ERROR = "Something went wrong. Please try again.";

type PickerKey = "country" | "state" | "city";
type Option = { id: number; label: string };

/** Pull a human message out of an RTK Query error or an unsuccessful response. */
const serverMessage = (e: unknown): string => {
  const anyE = e as { data?: { message?: unknown }; message?: unknown } | null;
  const m = anyE?.data?.message ?? anyE?.message;
  return typeof m === "string" && m.trim() ? m : GENERIC_ERROR;
};

/* --------------------------------------------------------------- PickerCard */

type PickerCardProps = {
  icon: string;
  title: string;
  placeholder: string;
  searchPlaceholder: string;
  value?: string;
  options: Option[];
  open: boolean;
  loading: boolean;
  /** Country: separate search field inside the dropdown (220px list, 44px rows).
   *  State/City: the value line itself becomes the search input (42px rows, ~5 visible). */
  inlineSearch: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (id: number) => void;
};

function PickerCard({
  icon,
  title,
  placeholder,
  searchPlaceholder,
  value,
  options,
  open,
  loading,
  inlineSearch,
  onToggle,
  onClose,
  onSelect,
}: PickerCardProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const rowH = inlineSearch ? 42 : 44;
  const listMax = inlineSearch ? rowH * 5 : 220;

  const searchInput = (
    <Box
      component="input"
      ref={inputRef}
      value={query}
      placeholder={searchPlaceholder}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      }}
      sx={
        inlineSearch
          ? {
              width: "100%",
              p: 0,
              border: "none",
              outline: "none",
              background: "transparent",
              color: C.inkPrimary,
              fontFamily: tokens.font.sans,
              fontSize: 16,
              fontWeight: 600,
              "&::placeholder": { color: C.iosPlaceholder, fontWeight: 400 },
            }
          : { ...fieldSx, height: 42 }
      }
    />
  );

  return (
    <ClickAwayListener onClickAway={() => open && onClose()}>
      <Box>
        <Box
          role="button"
          tabIndex={0}
          aria-expanded={open}
          onClick={onToggle}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !(open && inlineSearch)) {
              e.preventDefault();
              onToggle();
            }
          }}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            minHeight: 72,
            px: 2,
            borderRadius: "16px",
            background: "#241D18",
            border: `1px solid ${open ? ORANGE : C.line}`,
            cursor: "pointer",
            transition: "border-color 160ms ease",
            outline: "none",
            "&:focus-visible": { borderColor: ORANGE },
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              background: withAlpha(ORANGE, 0.15),
              color: ORANGE,
            }}
          >
            <Icon icon={icon} width={21} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box
              sx={{
                fontFamily: tokens.font.sans,
                fontSize: 12,
                fontWeight: 600,
                color: C.inkSecondary,
                mb: 0.25,
              }}
            >
              {title}
            </Box>
            {open && inlineSearch ? (
              searchInput
            ) : (
              <Box
                sx={{
                  fontFamily: tokens.font.sans,
                  fontSize: 16,
                  fontWeight: value ? 600 : 400,
                  color: value ? C.inkPrimary : C.iosPlaceholder,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {value || placeholder}
              </Box>
            )}
          </Box>
          {loading ? (
            <CircularProgress size={18} sx={{ color: ORANGE, flexShrink: 0 }} />
          ) : (
            <Box
              sx={{
                display: "flex",
                flexShrink: 0,
                color: C.inkSecondary,
                transform: open ? "rotate(180deg)" : "none",
                transition: "transform 200ms ease",
              }}
            >
              <Icon icon="ph:caret-down-bold" width={18} />
            </Box>
          )}
        </Box>

        {open && (
          <Box
            sx={{
              mt: 1,
              borderRadius: "14px",
              background: C.raised,
              border: `1px solid ${C.line}`,
              overflow: "hidden",
            }}
          >
            {!inlineSearch && <Box sx={{ p: 1 }}>{searchInput}</Box>}
            <Box sx={{ maxHeight: listMax, overflowY: "auto", overscrollBehavior: "contain" }}>
              {filtered.length === 0 ? (
                <Box
                  sx={{
                    height: rowH,
                    display: "flex",
                    alignItems: "center",
                    px: 2,
                    fontFamily: tokens.font.sans,
                    fontSize: 14,
                    color: C.iosPlaceholder,
                  }}
                >
                  {loading ? "Loading…" : "No results"}
                </Box>
              ) : (
                filtered.map((o) => {
                  const selected = o.label === value;
                  return (
                    <ButtonBase
                      key={o.id}
                      onClick={() => onSelect(o.id)}
                      sx={{
                        width: "100%",
                        height: rowH,
                        px: 2,
                        justifyContent: "space-between",
                        gap: 1,
                        fontFamily: tokens.font.sans,
                        fontSize: 15,
                        fontWeight: selected ? 600 : 400,
                        color: selected ? ORANGE : C.inkPrimary,
                        textAlign: "left",
                        borderBottom: `1px solid ${C.line}`,
                        "&:last-of-type": { borderBottom: "none" },
                        "&:hover": { background: "rgba(255,255,255,0.05)" },
                      }}
                    >
                      <Box
                        component="span"
                        sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {o.label}
                      </Box>
                      {selected && <Icon icon="ph:check-bold" width={16} />}
                    </ButtonBase>
                  );
                })
              )}
            </Box>
          </Box>
        )}
      </Box>
    </ClickAwayListener>
  );
}

/* ----------------------------------------------------------------- HomeTown */

const HomeTown: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get("mode") === "edit";
  const showAlert = useOnboardingAlert();

  const allCountries = useAppSelector((state) => state.appConfig.countries);
  const countries = useMemo<Country[]>(
    () =>
      (allCountries || []).filter(
        (c) => c.is_show === undefined || c.is_show === null || Number(c.is_show) === 1,
      ),
    [allCountries],
  );
  const user = useAppSelector(userSelector);

  const [getStatesByCountry] = useGetStatesByCountryMutation();
  const [getCitiesByState] = useGetCitiesByStateMutation();
  const [saveUserPersonalInformation] = useSaveUserPersonalInformationMutation();
  const [getAccountSettingInformation] = useGetAccountSettingInformationMutation();

  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [states, setStates] = useState<State[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [openPicker, setOpenPicker] = useState<PickerKey | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingStates, setIsLoadingStates] = useState(false);
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const prefillDone = useRef(false);

  const showApiError = useCallback(
    (e: unknown) => showAlert({ title: "Oops", message: serverMessage(e), style: "error" }),
    [showAlert],
  );

  // Prefill a saved home town (first sign-up and edit mode)
  useEffect(() => {
    if (prefillDone.current || !user?.id || countries.length === 0) return;
    prefillDone.current = true;
    (async () => {
      try {
        const response = await getAccountSettingInformation({ user_id: user.id }).unwrap();
        const info = response?.success ? response.user_information : null;
        if (!info?.home_town_country_id) return;
        const country = countries.find((c) => c.id === Number(info.home_town_country_id));
        if (!country) return;
        setSelectedCountry(country);

        setIsLoadingStates(true);
        const statesRes = await getStatesByCountry({ country_id: country.id }).unwrap();
        const stateList = statesRes?.success ? statesRes.stateNames || [] : [];
        setStates(stateList);
        setIsLoadingStates(false);
        const state = stateList.find((s) => s.id === Number(info.home_town_state_id));
        if (!state) return;
        setSelectedState(state);

        setIsLoadingCities(true);
        const citiesRes = await getCitiesByState({ state_id: state.id }).unwrap();
        const cityList = citiesRes?.success ? citiesRes.cities || [] : [];
        setCities(cityList);
        setIsLoadingCities(false);
        const city = cityList.find((c) => c.id === Number(info.home_town_city_id));
        if (city) setSelectedCity(city);
      } catch {
        // Prefill is best-effort; the user can still pick manually.
        setIsLoadingStates(false);
        setIsLoadingCities(false);
      }
    })();
  }, [user?.id, countries, getAccountSettingInformation, getStatesByCountry, getCitiesByState]);

  const handleCountrySelect = async (id: number) => {
    const country = countries.find((c) => c.id === id);
    setOpenPicker(null);
    if (!country) return;
    setSelectedCountry(country);
    setSelectedState(null);
    setSelectedCity(null);
    setStates([]);
    setCities([]);
    setIsLoadingStates(true);
    try {
      const res = await getStatesByCountry({ country_id: country.id }).unwrap();
      if (!res?.success) throw res;
      setStates(res.stateNames || []);
    } catch (e) {
      showApiError(e);
    } finally {
      setIsLoadingStates(false);
    }
  };

  const handleStateSelect = async (id: number) => {
    const state = states.find((s) => s.id === id);
    setOpenPicker(null);
    if (!state) return;
    setSelectedState(state);
    setSelectedCity(null);
    setCities([]);
    setIsLoadingCities(true);
    try {
      const res = await getCitiesByState({ state_id: state.id }).unwrap();
      if (!res?.success) throw res;
      setCities(res.cities || []);
    } catch (e) {
      showApiError(e);
    } finally {
      setIsLoadingCities(false);
    }
  };

  const handleCitySelect = (id: number) => {
    const city = cities.find((c) => c.id === id);
    setOpenPicker(null);
    if (city) setSelectedCity(city);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!selectedCountry) {
      showAlert({ title: "Select Country", message: "Please select a country.", style: "warning" });
      return;
    }
    if (!selectedState) {
      showAlert({ title: "Select State", message: "Please select a state.", style: "warning" });
      return;
    }
    if (!selectedCity) {
      showAlert({ title: "Select City", message: "Please select a city.", style: "warning" });
      return;
    }
    if (!user?.id) {
      showApiError(null);
      return;
    }

    setIsSaving(true);
    try {
      const response = await saveUserPersonalInformation({
        city_id: selectedCity.id,
        country_id: selectedCountry.id,
        state_id: selectedState.id,
        user_id: user.id,
        city: selectedCity.city,
        country_name: selectedCountry.name,
        state: selectedState.state_name,
        information_type: 1,
        is_public: 0,
      }).unwrap();
      if (!response?.success) {
        showApiError(response);
      } else if (isEditMode) {
        navigate(-1);
      } else {
        navigate("/school");
      }
    } catch (e) {
      showApiError(e);
    } finally {
      setIsSaving(false);
    }
  };

  const toggle = (key: PickerKey) => setOpenPicker((cur) => (cur === key ? null : key));
  const close = (key: PickerKey) => setOpenPicker((cur) => (cur === key ? null : cur));

  const countryOptions = useMemo(() => countries.map((c) => ({ id: c.id, label: c.name })), [countries]);
  const stateOptions = useMemo(() => states.map((s) => ({ id: s.id, label: s.state_name })), [states]);
  const cityOptions = useMemo(() => cities.map((c) => ({ id: c.id, label: c.city })), [cities]);

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        title="Home Town"
        subtitle="Select your home town location"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        onSkip={isEditMode ? undefined : () => navigate("/school")}
      />

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, mb: 3 }}>
        <PickerCard
          icon="ph:globe-hemisphere-west-fill"
          title="Country"
          placeholder="Select Country"
          searchPlaceholder="Search country…"
          value={selectedCountry?.name}
          options={countryOptions}
          open={openPicker === "country"}
          loading={false}
          inlineSearch={false}
          onToggle={() => toggle("country")}
          onClose={() => close("country")}
          onSelect={handleCountrySelect}
        />

        <Fade in={!!selectedCountry} timeout={250} unmountOnExit>
          <Box>
            <PickerCard
              icon="ph:map-trifold-fill"
              title="State / Province"
              placeholder="Select State"
              searchPlaceholder="Search state…"
              value={selectedState?.state_name}
              options={stateOptions}
              open={openPicker === "state"}
              loading={isLoadingStates}
              inlineSearch
              onToggle={() => toggle("state")}
              onClose={() => close("state")}
              onSelect={handleStateSelect}
            />
          </Box>
        </Fade>

        <Fade in={!!selectedState} timeout={250} unmountOnExit>
          <Box>
            <PickerCard
              icon="ph:buildings-fill"
              title="City"
              placeholder="Select City"
              searchPlaceholder="Search city…"
              value={selectedCity?.city}
              options={cityOptions}
              open={openPicker === "city"}
              loading={isLoadingCities}
              inlineSearch
              onToggle={() => toggle("city")}
              onClose={() => close("city")}
              onSelect={handleCitySelect}
            />
          </Box>
        </Fade>
      </Box>

      <OnboardingCTA onClick={handleSave} loading={isSaving}>
        {"Save" + ARROW}
      </OnboardingCTA>
    </Box>
  );
};

export default HomeTown;
