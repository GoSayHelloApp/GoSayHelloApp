import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { Loader } from "@googlemaps/js-api-loader";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppSelector } from "../../redux/store";
import {
  useGetEducationalInstitutesMutation,
  useSaveUserPersonalInformationMutation,
  useGetAccountSettingInformationMutation,
} from "../../services/appconfiguration/configApi";
import { userSelector } from "../../services/auth/authSelectors";
import {
  ARROW,
  AccentTitle,
  ORANGE,
  OnboardingCTA,
  OnboardingHeader,
  SectionCard,
  fieldSx,
  useOnboardingAlert,
} from "../../components/onboarding/OnboardingKit";
import { listTokens as tokens } from "../events/listTokens";

/**
 * Business profile (iOS BusinessInfoVCV): address (Google Places) + who can see it,
 * description (300 chars), website, category chips, institution (category 1 only).
 * Every field is optional.
 */

const C = tokens.color;
const MAX_DESC = 300;

interface School {
  id: number;
  institute_name: string;
}

type CardKey = "address" | "description" | "website" | "institution";

const FALLBACK_BUSINESS_TYPES = [
  { id: 1, name: "University/School", is_show: 1 },
  { id: 2, name: "Other", is_show: 1 },
];

/** host part of a URL ("https://a.b/c" → "a.b") */
const hostOf = (url: string) =>
  url
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .split(/[/?#]/)[0];

const isEmptyWebsite = (url: string) => {
  const t = url.trim();
  return t === "" || t.toLowerCase() === "https://";
};

const hostLooksValid = (url: string) => {
  const host = hostOf(url);
  return host.includes(".") && !host.startsWith(".") && !host.endsWith(".");
};

const errorMessage = (err: unknown) => {
  const e = err as { data?: { message?: string }; message?: string } | undefined;
  return e?.data?.message || e?.message || "Something went wrong. Please try again.";
};

/* ---------------------------------------------------------------- dropdown */

const dropdownSx = {
  position: "absolute" as const,
  top: "calc(100% + 6px)",
  left: 0,
  right: 0,
  zIndex: 20,
  maxHeight: 240,
  overflowY: "auto" as const,
  background: C.raised,
  border: `1px solid ${C.line}`,
  borderRadius: "14px",
  boxShadow: tokens.shadow.lift,
  py: 0.5,
};

function DropdownRow({
  icon,
  text,
  onPick,
}: {
  icon: string;
  text: string;
  onPick: () => void;
}) {
  return (
    <ButtonBase
      // pick on mousedown so the input's blur doesn't close the list first
      onMouseDown={(e) => {
        e.preventDefault();
        onPick();
      }}
      sx={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: 1.25,
        px: 1.75,
        py: 1.25,
        textAlign: "left",
        color: C.inkPrimary,
        fontFamily: tokens.font.sans,
        fontSize: 14,
        "&:hover": { background: "rgba(255,255,255,0.05)" },
      }}
    >
      <Icon icon={icon} width={18} color={ORANGE} style={{ flexShrink: 0 }} />
      <Box sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
        {text}
      </Box>
    </ButtonBase>
  );
}

/* ------------------------------------------------------------------ screen */

const BusinessInfo: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get("mode") === "edit";
  const showAlert = useOnboardingAlert();

  const user = useAppSelector(userSelector);
  const businessTypesConfig = useAppSelector((s) => s.appConfig.businessTypes);
  const privacyPolicy = useAppSelector((s) => s.appConfig.privacyPolicy);

  const [getEducationalInstitutes] = useGetEducationalInstitutesMutation();
  const [saveUserPersonalInformation] = useSaveUserPersonalInformationMutation();
  const [getAccountSettingInformation] = useGetAccountSettingInformationMutation();

  // address
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [predictions, setPredictions] = useState<
    google.maps.places.AutocompletePrediction[]
  >([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [audienceId, setAudienceId] = useState<number | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // other fields
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [institutes, setInstitutes] = useState<School[]>([]);
  const [institute, setInstitute] = useState<School | null>(null);
  const [instQuery, setInstQuery] = useState("");
  const [instFocused, setInstFocused] = useState(false);

  const [highlight, setHighlight] = useState<CardKey | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const acService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);
  const placesDiv = useRef<HTMLDivElement>(null);

  const businessTypes = useMemo(() => {
    const shown = (businessTypesConfig ?? []).filter((b) => b.is_show === 1);
    return shown.length ? shown : FALLBACK_BUSINESS_TYPES;
  }, [businessTypesConfig]);

  const audiences = useMemo(() => privacyPolicy ?? [], [privacyPolicy]);
  const effectiveAudienceId = audienceId ?? audiences[0]?.id ?? null;
  const audienceText =
    audiences.find((a) => a.id === effectiveAudienceId)?.audience ?? "Everyone";

  const preferencesRule = () =>
    navigate(
      (user?.UserPreferences?.length ?? 0) >= 3 ? "/nearby" : "/preferences",
    );

  /* Google Places (same loader options as components/AddressAutocomplete) */
  useEffect(() => {
    let cancelled = false;
    const loader = new Loader({
      apiKey: process.env.REACT_APP_GOOGLE_MAP_API as string,
      version: "weekly",
      libraries: ["places"],
    });
    loader
      .importLibrary("places")
      .then(() => {
        if (cancelled) return;
        acService.current = new google.maps.places.AutocompleteService();
        if (placesDiv.current) {
          placesService.current = new google.maps.places.PlacesService(
            placesDiv.current,
          );
        }
      })
      .catch((e) => console.error("Google Places failed to load", e));
    return () => {
      cancelled = true;
    };
  }, []);

  /* prefill from saved business info */
  useEffect(() => {
    if (!user?.id) return;
    getAccountSettingInformation({ user_id: user.id })
      .unwrap()
      .then((response) => {
        const a = response?.user_information?.AddressInformation;
        if (!response?.success || !a?.success) return;
        if (a.address) {
          setAddress(a.address);
          // a saved address counts as already picked
          setLat(Number(a.address_lat) || 0);
          setLng(Number(a.address_long) || 0);
        }
        if (a.description) setDescription(String(a.description).slice(0, MAX_DESC));
        if (a.website_link) setWebsite(a.website_link);
        if (a.business_type_id) setCategoryId(Number(a.business_type_id));
        if (a.institute_id) {
          setInstitute({ id: a.institute_id, institute_name: a.school_name || "" });
          setInstQuery(a.school_name || "");
        }
        if (a.address_audience) setAudienceId(Number(a.address_audience));
      })
      .catch((e) => console.error("Error fetching business info", e));
  }, [user?.id, getAccountSettingInformation]);

  /* institutes list (only needed for category 1) */
  useEffect(() => {
    if (categoryId !== 1 || !user?.id || institutes.length) return;
    getEducationalInstitutes({ user_id: user.id })
      .unwrap()
      .then((r) => {
        if (r?.success && r.EducationalInstitutes) setInstitutes(r.EducationalInstitutes);
      })
      .catch((e) => console.error("Error fetching institutes", e));
  }, [categoryId, user?.id, institutes.length, getEducationalInstitutes]);

  const instMatches = useMemo(() => {
    const q = instQuery.trim().toLowerCase();
    if (!q || (institute && institute.institute_name === instQuery)) return [];
    return institutes
      .filter((s) => s.institute_name.toLowerCase().includes(q))
      .slice(0, 30);
  }, [instQuery, institutes, institute]);

  /* ---------------------------------------------------------- handlers */

  const onAddressChange = (text: string) => {
    setAddress(text);
    setLat(null);
    setLng(null);
    if (highlight === "address") setHighlight(null);
    if (!text.trim() || !acService.current) {
      setPredictions([]);
      setShowPredictions(false);
      return;
    }
    acService.current.getPlacePredictions({ input: text }, (results) => {
      setPredictions(results ?? []);
      setShowPredictions(!!results?.length);
    });
  };

  const pickPrediction = (p: google.maps.places.AutocompletePrediction) => {
    setShowPredictions(false);
    setPredictions([]);
    setAddress(p.description);
    const ps = placesService.current;
    if (!ps) return;
    ps.getDetails(
      { placeId: p.place_id, fields: ["geometry", "formatted_address", "name"] },
      (place, status) => {
        if (status !== google.maps.places.PlacesServiceStatus.OK || !place) return;
        setAddress(place.formatted_address || place.name || p.description);
        if (place.geometry?.location) {
          setLat(place.geometry.location.lat());
          setLng(place.geometry.location.lng());
        }
      },
    );
  };

  const fail = (
    card: CardKey,
    title: string,
    message: string,
    style: "warning" | "error" = "warning",
  ) => {
    setHighlight(card);
    showAlert({ title, message, style });
  };

  const handleSave = async () => {
    if (!user?.id || isSaving) return;
    const addr = address.trim();
    const desc = description.trim();
    const web = website.trim();

    if (addr && (lat === null || lng === null)) {
      return fail("address", "Select Address", "Please pick your address from the suggestions list.");
    }
    if (description.length > MAX_DESC) {
      return fail("description", "Description Too Long", "Description must be 300 characters or less.");
    }
    if (!isEmptyWebsite(web) && !hostLooksValid(web)) {
      return fail(
        "website",
        "Invalid Website URL",
        "Please enter a valid website URL (e.g. https://yourbusiness.com)",
        "error",
      );
    }
    if (categoryId === 1 && !institute) {
      return fail("institution", "Select Institution", "Please select a school or university from the list.");
    }
    setHighlight(null);

    // is_public=0 is always appended once by the configApi mutation itself, so it isn't passed here
    const params: Parameters<typeof saveUserPersonalInformation>[0] = {
      information_type: 4,
      user_id: user.id,
      country_id: 1,
      country_name: "country_namefix",
      state: "statefix",
      city: "cityfix",
      address: addr,
      description: desc,
      website_link: isEmptyWebsite(web) ? "" : web,
      address_lat: addr ? lat ?? 0 : 0,
      address_long: addr ? lng ?? 0 : 0,
    };
    if (!addr) params.update_address = 1;
    if (categoryId !== null) params.business_type_id = categoryId;
    if (effectiveAudienceId !== null) params.address_audience = effectiveAudienceId;
    if (categoryId === 1 && institute) params.education_id = institute.id;

    setIsSaving(true);
    try {
      const response = await saveUserPersonalInformation(params).unwrap();
      if (response?.success) {
        if (isEditMode) navigate(-1);
        else preferencesRule();
      } else {
        showAlert({
          title: "Save Failed",
          message: response?.message || "Something went wrong. Please try again.",
          style: "error",
        });
      }
    } catch (err) {
      showAlert({ title: "Save Failed", message: errorMessage(err), style: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  /* ------------------------------------------------------------- render */

  const websiteValid = !isEmptyWebsite(website) && hostLooksValid(website);

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        variant="large"
        title={<AccentTitle plain="Business " accent="Profile" />}
        subtitle="Set up your business presence"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        onSkip={isEditMode ? undefined : preferencesRule}
        skipLabel="Skip →"
      />

      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {/* ADDRESS */}
        <SectionCard label="Address" icon="ph:map-pin-fill" highlight={highlight === "address"}>
          <Box sx={{ position: "relative" }}>
            <Box
              component="input"
              value={address}
              placeholder="Search your business address"
              autoComplete="off"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onAddressChange(e.target.value)}
              onFocus={() => predictions.length > 0 && setShowPredictions(true)}
              onBlur={() => setShowPredictions(false)}
              sx={fieldSx}
            />
            {showPredictions && predictions.length > 0 && (
              <Box sx={dropdownSx}>
                <Box sx={{ display: "flex", justifyContent: "flex-end", px: 0.5 }}>
                  <ButtonBase
                    aria-label="Close suggestions"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowPredictions(false);
                    }}
                    sx={{ width: 28, height: 28, borderRadius: "50%", color: C.inkSecondary }}
                  >
                    <Icon icon="ph:x-bold" width={14} />
                  </ButtonBase>
                </Box>
                {predictions.map((p) => (
                  <DropdownRow
                    key={p.place_id}
                    icon="ph:map-pin-fill"
                    text={p.description}
                    onPick={() => pickPrediction(p)}
                  />
                ))}
              </Box>
            )}
          </Box>

          <ButtonBase
            onClick={() => setPrivacyOpen((o) => !o)}
            sx={{
              mt: 1.25,
              display: "flex",
              alignItems: "center",
              gap: 1,
              px: 0.5,
              py: 0.5,
              borderRadius: 2,
              color: C.inkSecondary,
              fontFamily: tokens.font.sans,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <Icon icon="ph:lock-simple-fill" width={15} color={ORANGE} />
            {audienceText}
            <Icon
              icon="ph:caret-down-bold"
              width={13}
              style={{
                transition: "transform 160ms ease",
                transform: privacyOpen ? "rotate(180deg)" : "none",
              }}
            />
          </ButtonBase>

          {privacyOpen && (
            <Box
              sx={{
                mt: 1,
                p: 1.5,
                borderRadius: "14px",
                background: C.iosFieldBg,
                border: `1px solid rgba(255,255,255,0.08)`,
              }}
            >
              <Box
                sx={{
                  fontFamily: tokens.font.sans,
                  fontWeight: 700,
                  fontSize: 14,
                  color: C.inkPrimary,
                  mb: 1,
                }}
              >
                Who can see your address?
              </Box>
              {audiences.length === 0 && (
                <Box sx={{ fontSize: 13, color: C.inkMuted }}>Everyone</Box>
              )}
              {audiences.map((a) => {
                const on = a.id === effectiveAudienceId;
                return (
                  <ButtonBase
                    key={a.id}
                    onClick={() => {
                      setAudienceId(a.id);
                      setPrivacyOpen(false);
                    }}
                    sx={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 1,
                      py: 1,
                      px: 0.5,
                      borderRadius: 2,
                      color: C.inkPrimary,
                      fontFamily: tokens.font.sans,
                      fontSize: 14,
                      fontWeight: on ? 700 : 500,
                      textAlign: "left",
                    }}
                  >
                    {a.audience}
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        flexShrink: 0,
                        borderRadius: "50%",
                        border: `2px solid ${on ? ORANGE : "rgba(255,255,255,0.3)"}`,
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {on && (
                        <Box sx={{ width: 10, height: 10, borderRadius: "50%", background: ORANGE }} />
                      )}
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          )}
        </SectionCard>

        {/* ABOUT YOUR BUSINESS */}
        <SectionCard
          label="About your business"
          icon="ph:text-align-left"
          highlight={highlight === "description"}
        >
          <Box
            component="textarea"
            value={description}
            placeholder="Tell people what makes your business special..."
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
              setDescription(e.target.value.slice(0, MAX_DESC));
              if (highlight === "description") setHighlight(null);
            }}
            rows={4}
            sx={{
              ...fieldSx,
              height: "auto",
              minHeight: 80,
              py: 1.5,
              resize: "vertical",
              lineHeight: 1.5,
              display: "block",
            }}
          />
          <Box
            sx={{
              mt: 0.75,
              textAlign: "right",
              fontFamily: tokens.font.sans,
              fontSize: 12,
              fontWeight: 600,
              color: description.length >= 280 ? ORANGE : C.inkMuted,
            }}
          >
            {description.length} / {MAX_DESC}
          </Box>
        </SectionCard>

        {/* WEBSITE */}
        <SectionCard label="Website" icon="ph:link" highlight={highlight === "website"}>
          <Box sx={{ position: "relative" }}>
            <Box
              component="input"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              value={website}
              placeholder="https://yourbusiness.com"
              onFocus={() => !website && setWebsite("https://")}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setWebsite(e.target.value);
                if (highlight === "website") setHighlight(null);
              }}
              sx={{ ...fieldSx, pr: 5 }}
            />
            {websiteValid && (
              <Box
                sx={{
                  position: "absolute",
                  right: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  display: "flex",
                  color: ORANGE,
                }}
              >
                <Icon icon="ph:compass-fill" width={20} />
              </Box>
            )}
          </Box>
        </SectionCard>

        {/* CATEGORY */}
        <SectionCard label="Category" icon="ph:tag-fill" sx={{ minWidth: 0, overflow: "hidden" }}>
          <Box
            sx={{
              display: "flex",
              gap: 1,
              overflowX: "auto",
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
            }}
          >
            {businessTypes.map((b) => {
              const on = categoryId === b.id;
              return (
                <ButtonBase
                  key={b.id}
                  onClick={() => {
                    setCategoryId(b.id);
                    if (highlight === "institution") setHighlight(null);
                  }}
                  sx={{
                    flexShrink: 0,
                    height: 44,
                    px: 2.25,
                    borderRadius: "22px",
                    whiteSpace: "nowrap",
                    fontFamily: tokens.font.sans,
                    fontWeight: 600,
                    fontSize: 14,
                    background: on ? ORANGE : C.iosFieldBg,
                    color: on ? "#FFFFFF" : C.inkPrimary,
                    border: `1px solid ${on ? ORANGE : "rgba(255,255,255,0.08)"}`,
                    transition: "background 160ms ease",
                  }}
                >
                  {b.name}
                </ButtonBase>
              );
            })}
          </Box>
        </SectionCard>

        {/* INSTITUTION (category 1 only) */}
        {categoryId === 1 && (
          <SectionCard
            label="Institution"
            icon="ph:graduation-cap-fill"
            highlight={highlight === "institution"}
          >
            <Box sx={{ position: "relative" }}>
              <Box
                component="input"
                value={instQuery}
                placeholder="Search school or university..."
                autoComplete="off"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setInstQuery(e.target.value);
                  setInstitute(null);
                  if (highlight === "institution") setHighlight(null);
                }}
                onFocus={() => setInstFocused(true)}
                onBlur={() => setInstFocused(false)}
                sx={fieldSx}
              />
              {instFocused && instMatches.length > 0 && (
                <Box sx={dropdownSx}>
                  {instMatches.map((s) => (
                    <DropdownRow
                      key={s.id}
                      icon="ph:buildings-fill"
                      text={s.institute_name}
                      onPick={() => {
                        setInstitute(s);
                        setInstQuery(s.institute_name);
                        setInstFocused(false);
                      }}
                    />
                  ))}
                </Box>
              )}
            </Box>
          </SectionCard>
        )}
      </Box>

      <Box sx={{ mt: 3 }}>
        <OnboardingCTA onClick={handleSave} loading={isSaving}>
          {(isEditMode ? "Save Changes" : "Save & Continue") + ARROW}
        </OnboardingCTA>
      </Box>

      <div ref={placesDiv} style={{ display: "none" }} />
    </Box>
  );
};

export default BusinessInfo;
