import React, { useCallback, useEffect, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppSelector } from "../../redux/store";
import {
  useSaveUserPersonalInformationMutation,
  useGetAccountSettingInformationMutation,
  useDeleteUserPersonalInformationMutation,
} from "../../services/appconfiguration/configApi";
import { userSelector } from "../../services/auth/authSelectors";
import {
  ARROW,
  MaxNotice,
  NumberedEntry,
  ORANGE,
  OnboardingCTA,
  OnboardingHeader,
  SectionCard,
  fieldSx,
  useOnboardingAlert,
} from "../../components/onboarding/OnboardingKit";
import { listTokens as tokens } from "../events/listTokens";
import { withAlpha } from "../events/invitation/useColorExtraction";

/**
 * Work step (iOS WorkVC): free-text company name, "Add Work Place" saves immediately;
 * trash asks for confirmation and deletes immediately. Max 3.
 */

const MAX_WORK_PLACES = 3;
const MIN_NAME_LENGTH = 4;
const GENERIC_ERROR = "Something went wrong. Please try again.";

interface SavedWorkPlace {
  name: string;
  user_work_place_id?: number;
}

const errorMessage = (e: unknown): string => {
  const err = e as { data?: { message?: string }; message?: string } | undefined;
  return err?.data?.message || err?.message || GENERIC_ERROR;
};

const Work: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get("mode") === "edit";
  const user = useAppSelector(userSelector);
  const userId = user?.id;
  const showAlert = useOnboardingAlert();

  const [saveUserPersonalInformation] = useSaveUserPersonalInformationMutation();
  const [getAccountSettingInformation] = useGetAccountSettingInformationMutation();
  const [deleteUserPersonalInformation] = useDeleteUserPersonalInformationMutation();

  const [workPlaces, setWorkPlaces] = useState<SavedWorkPlace[]>([]);
  const [companyName, setCompanyName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // first sign-up: users who already picked 3+ interests skip the Preferences step
  const nextRoute = (user?.UserPreferences?.length ?? 0) >= 3 ? "/nearby" : "/preferences";
  const goNext = () => navigate(nextRoute);

  const showError = useCallback(
    (message: string) => showAlert({ title: "Oops", message, style: "error" }),
    [showAlert],
  );

  /** Reload saved work places from the server (gives us the ids needed for deletion). */
  const refreshWorkPlaces = useCallback(async (): Promise<SavedWorkPlace[] | null> => {
    if (!userId) return null;
    try {
      const response = await getAccountSettingInformation({ user_id: userId }).unwrap();
      const list: unknown = response?.user_information?.WorkPlaceInformation;
      const next: SavedWorkPlace[] = Array.isArray(list)
        ? list
            .filter((w) => w && w.company_name)
            .map((w) => ({
              name: w.company_name as string,
              user_work_place_id: w.id ?? w.user_work_place_id,
            }))
        : [];
      setWorkPlaces(next);
      return next;
    } catch (e) {
      showError(errorMessage(e));
      return null;
    }
  }, [userId, getAccountSettingInformation, showError]);

  useEffect(() => {
    refreshWorkPlaces();
  }, [refreshWorkPlaces]);

  const handleAdd = async () => {
    if (isSaving) return;
    const name = companyName.trim();
    if (!name) {
      showAlert({
        title: "Missing Info",
        message: "Please enter a company name.",
        style: "warning",
      });
      return;
    }
    if (name.length < MIN_NAME_LENGTH) {
      showAlert({
        title: "Too Short",
        message: "Company name must be at least 4 characters.",
        style: "warning",
      });
      return;
    }
    if (workPlaces.length >= MAX_WORK_PLACES || !userId) return;

    // slots are positional: existing[0] → first_company_name, … new one in the next empty slot
    const names = [...workPlaces.map((w) => w.name), name];
    setIsSaving(true);
    try {
      const response = await saveUserPersonalInformation({
        user_id: userId,
        information_type: 0,
        first_company_name: names[0],
        second_company_name: names[1],
        third_company_name: names[2],
      }).unwrap();
      if (response && response.success === false) {
        showError(response.message || GENERIC_ERROR);
        return;
      }
      setCompanyName("");
      const next = await refreshWorkPlaces();
      if (!isEditMode && next && next.length >= MAX_WORK_PLACES) goNext();
    } catch (e) {
      showError(errorMessage(e));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteWorkPlace = async (place: SavedWorkPlace) => {
    if (!userId || !place.user_work_place_id) {
      showError(GENERIC_ERROR);
      return;
    }
    try {
      const response = await deleteUserPersonalInformation({
        user_id: userId,
        information_type: 0,
        user_work_place_id: place.user_work_place_id,
      }).unwrap();
      if (response && response.success === false) {
        showError(response.message || GENERIC_ERROR);
        return; // keep the row: the server did not delete it
      }
      await refreshWorkPlaces();
    } catch (e) {
      showError(errorMessage(e));
    }
  };

  const confirmDelete = (place: SavedWorkPlace) =>
    showAlert({
      title: "Remove Work Place",
      message: "Are you sure you want to remove this work place?",
      icon: "ph:trash-fill",
      style: "error",
      button: "Remove",
      onConfirm: () => deleteWorkPlace(place),
    });

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        title="Work Place"
        subtitle="Add your work places (up to 3)"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        onSkip={isEditMode ? undefined : goNext}
      />

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {workPlaces.map((place, i) => (
          <NumberedEntry
            key={`${place.user_work_place_id ?? "w"}-${i}`}
            index={i + 1}
            name={place.name}
            onDelete={() => confirmDelete(place)}
          />
        ))}

        {workPlaces.length >= MAX_WORK_PLACES ? (
          <MaxNotice text="Maximum 3 work places added" />
        ) : (
          <SectionCard>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  borderRadius: "12px",
                  display: "grid",
                  placeItems: "center",
                  background: withAlpha(ORANGE, 0.14),
                  color: ORANGE,
                }}
              >
                <Icon icon="ph:buildings-fill" width={22} />
              </Box>
              <Box
                component="input"
                type="text"
                value={companyName}
                placeholder="Company name (min. 4 chars)"
                aria-label="Company name"
                autoComplete="organization"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCompanyName(e.target.value)
                }
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === "Enter") handleAdd();
                }}
                sx={{ ...fieldSx, flex: 1, minWidth: 0 }}
              />
            </Box>

            <ButtonBase
              onClick={handleAdd}
              disabled={isSaving}
              sx={{
                mt: 1.5,
                width: "100%",
                height: 46,
                borderRadius: "12px",
                background: ORANGE,
                color: "#FFFFFF",
                fontFamily: tokens.font.sans,
                fontWeight: 700,
                fontSize: 15,
                gap: 1,
                "&:hover": { filter: "brightness(1.06)" },
              }}
            >
              {isSaving ? (
                <CircularProgress size={20} sx={{ color: "#FFFFFF" }} />
              ) : (
                <>
                  <Icon icon="ph:plus-bold" width={16} />
                  Add Work Place
                </>
              )}
            </ButtonBase>
          </SectionCard>
        )}
      </Box>

      {!isEditMode && (
        <Box sx={{ mt: 4 }}>
          <OnboardingCTA onClick={goNext}>{"Continue" + ARROW}</OnboardingCTA>
        </Box>
      )}
    </Box>
  );
};

export default Work;
