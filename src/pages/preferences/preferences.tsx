import { useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useAddPreferencesMutation,
  useGetPreferencesQuery,
} from "../../services/preferences/preferenceApi";
import {
  PreferenceType,
  UserPreference,
} from "../../models/responseModels/preferences";
import { useAppDispatch, useAppSelector } from "../../redux/store";
import { userSelector } from "../../services/auth/authSelectors";
import { userPreferencesRequest } from "../../models/requestModels/preferences";
import { setUserPreferences } from "../../services/auth/authSlice";
import {
  buildEventTicketsPath,
  clearTicketPurchaseReturn,
  getTicketPurchaseReturn,
} from "../../utils/ticketPurchaseReturn";
import {
  ARROW,
  AccentTitle,
  OnboardingCTA,
  OnboardingHeader,
  useOnboardingAlert,
} from "../../components/onboarding/OnboardingKit";
import {
  categoryStripSx,
  categoryTabSx,
  counterPillSx,
  loadingTextSx,
  progressFillSx,
  progressTrackSx,
  pulseSx,
  tagGridSx,
  tagSx,
  trayChipSx,
  trayEmptySx,
  trayLabelSx,
  trayRemoveSx,
  trayRowSx,
} from "../../ui/components/preferences/styles";

/**
 * "Your Interests" (iOS PreferencesVC): pick 3–10 interests across categories.
 */

const MIN = 3;
const MAX = 10;

const errorMessage = (err: unknown) => {
  const e = err as
    | { data?: { message?: string }; message?: string; error?: string }
    | undefined;
  return (
    e?.data?.message ||
    e?.message ||
    e?.error ||
    "Something went wrong. Please try again."
  );
};

export default function Preferences() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const showAlert = useOnboardingAlert();
  const user = useAppSelector(userSelector);
  const isEditMode =
    new URLSearchParams(location.search).get("mode") === "edit";

  const { data, isLoading, isError, error } = useGetPreferencesQuery();
  const [addPreferences, { isLoading: saving }] = useAddPreferencesMutation();

  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [selected, setSelected] = useState<PreferenceType[]>([]);
  const [pulse, setPulse] = useState(0);
  const preselected = useRef(false);

  const categories = useMemo(() => data?.Preferences ?? [], [data]);
  const currentCategory =
    categories.find((c) => c.id === categoryId) ?? categories[0];

  /** type id → its own category name (fixes preference_name using the open tab) */
  const categoryNameByType = useMemo(() => {
    const m = new Map<number, string>();
    categories.forEach((c) => c.types.forEach((t) => m.set(t.id, c.name)));
    return m;
  }, [categories]);

  // first category selected by default
  useEffect(() => {
    if (categoryId === null && categories.length) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  // pre-select saved interests (first sign-up and edit)
  useEffect(() => {
    if (preselected.current || !categories.length) return;
    preselected.current = true;
    const saved = user?.UserPreferences ?? [];
    if (!saved.length) return;
    const byId = new Map<number, PreferenceType>();
    categories.forEach((c) => c.types.forEach((t) => byId.set(t.id, t)));
    const picked: PreferenceType[] = [];
    saved.forEach((up) => {
      const t = byId.get(up.preference_type_id);
      if (t && !picked.some((p) => p.id === t.id)) picked.push(t);
    });
    setSelected(picked.slice(0, MAX));
  }, [categories, user?.UserPreferences]);

  // load failure
  useEffect(() => {
    if (isError) {
      showAlert({
        title: "Something went wrong",
        message: errorMessage(error),
        style: "error",
      });
    }
  }, [isError, error, showAlert]);

  const isSelected = (t: PreferenceType) => selected.some((s) => s.id === t.id);

  const toggle = (t: PreferenceType) => {
    if (isSelected(t)) {
      setSelected((prev) => prev.filter((s) => s.id !== t.id));
      return;
    }
    if (selected.length >= MAX) {
      showAlert({
        title: "Maximum reached",
        message: "You can only select up to 10 interests.",
        style: "warning",
        icon: "ph:warning-circle-fill",
      });
      return;
    }
    if (selected.length === MIN - 1) setPulse((p) => p + 1);
    setSelected((prev) => [...prev, t]);
  };

  const remove = (t: PreferenceType) =>
    setSelected((prev) => prev.filter((s) => s.id !== t.id));

  const goNext = () => {
    const ticketReturn = getTicketPurchaseReturn();
    if (ticketReturn?.eventId) {
      const path = buildEventTicketsPath(ticketReturn.eventId);
      clearTicketPurchaseReturn();
      navigate(path);
      return;
    }
    if (isEditMode) navigate(-1);
    else navigate("/nearby");
  };

  const handleSubmit = () => {
    if (saving) return;
    if (selected.length < MIN) {
      showAlert({
        title: "Not enough interests",
        message: "Please select a minimum of 3 interests to continue.",
        style: "warning",
        icon: "ph:hand-tap-fill",
      });
      return;
    }
    const request: userPreferencesRequest = {
      user_id: user?.id,
      preferences_type_ids: selected.map((p) => p.id).join(","),
    };
    addPreferences(request)
      .unwrap()
      .then(() => {
        const preferences: UserPreference[] = selected.map((type) => ({
          id: type.id,
          preference_type_id: type.id,
          preference_name: categoryNameByType.get(type.id) ?? "",
          preference_type: type.name,
        }));
        dispatch(setUserPreferences(preferences));
        showAlert({
          title: "All set!",
          message: "Your interests have been saved.",
          style: "success",
          onConfirm: goNext,
          onDismiss: goNext,
        });
      })
      .catch((err) => {
        showAlert({
          title: "Save Failed",
          message: errorMessage(err),
          style: "error",
        });
      });
  };

  const count = selected.length;
  const remaining = MIN - count;
  const newestFirst = [...selected].reverse();

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        variant="large"
        title={<AccentTitle plain="Your " accent="Interests" />}
        subtitle="Pick at least 3 things you love"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        aside={
          <Box sx={counterPillSx}>
            {count} / {MAX}
          </Box>
        }
      />

      <Box sx={progressTrackSx}>
        <Box sx={{ ...progressFillSx, width: `${(count / MAX) * 100}%` }} />
      </Box>

      {categories.length > 0 && (
        <Box sx={categoryStripSx}>
          {categories.map((c) => (
            <ButtonBase
              key={c.id}
              disableRipple
              onClick={() => setCategoryId(c.id)}
              sx={categoryTabSx(currentCategory?.id === c.id)}
            >
              {c.name}
            </ButtonBase>
          ))}
        </Box>
      )}

      <Box sx={tagGridSx}>
        {isLoading ? (
          <Box sx={loadingTextSx}>Loading interests…</Box>
        ) : (
          currentCategory?.types.map((t) => {
            const on = isSelected(t);
            return (
              <ButtonBase key={t.id} onClick={() => toggle(t)} sx={tagSx(on)}>
                {on && <Icon icon="ph:check-bold" width={15} />}
                <Box
                  component="span"
                  sx={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t.name}
                </Box>
              </ButtonBase>
            );
          })
        )}
      </Box>

      <Box sx={trayLabelSx}>Selected</Box>
      <Box sx={trayRowSx}>
        {newestFirst.length === 0 ? (
          <Box sx={trayEmptySx}>Tap interests above to add them</Box>
        ) : (
          newestFirst.map((t) => (
            <Box key={t.id} sx={trayChipSx}>
              {t.name}
              <ButtonBase
                aria-label={`Remove ${t.name}`}
                onClick={() => remove(t)}
                sx={trayRemoveSx}
              >
                <Icon icon="ph:x-bold" width={12} />
              </ButtonBase>
            </Box>
          ))
        )}
      </Box>

      <Box key={pulse} sx={pulse > 0 ? pulseSx : undefined}>
        <OnboardingCTA
          onClick={handleSubmit}
          loading={saving}
          muted={count < MIN}
        >
          {count < MIN
            ? `Select ${remaining} more to continue`
            : `Save & Continue${ARROW}`}
        </OnboardingCTA>
      </Box>
    </Box>
  );
}
