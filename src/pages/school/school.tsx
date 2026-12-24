import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppSelector } from "../../redux/store";
import {
  useGetEducationalInstitutesMutation,
  useSaveUserPersonalInformationMutation,
  useGetAccountSettingInformationMutation,
  useDeleteUserPersonalInformationMutation,
} from "../../services/appconfiguration/configApi";
import { userSelector } from "../../services/auth/authSelectors";
import { EducationalInstitute } from "../../models/responseModels/location";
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
 * School step (iOS SchoolVC): search the institutes list, pick one, "Add School" saves
 * immediately; trash asks for confirmation and deletes immediately. Max 3.
 */

const C = tokens.color;
const MAX_SCHOOLS = 3;
const MAX_SUGGESTIONS = 6;
const NEXT_ROUTE = "/education-level";
const GENERIC_ERROR = "Something went wrong. Please try again.";

interface SavedSchool {
  name: string;
  user_school_info_id?: number;
}

const errorMessage = (e: unknown): string => {
  const err = e as { data?: { message?: string }; message?: string } | undefined;
  return err?.data?.message || err?.message || GENERIC_ERROR;
};

const School: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get("mode") === "edit";
  const user = useAppSelector(userSelector);
  const userId = user?.id;
  const showAlert = useOnboardingAlert();

  const [getEducationalInstitutes] = useGetEducationalInstitutesMutation();
  const [saveUserPersonalInformation] = useSaveUserPersonalInformationMutation();
  const [getAccountSettingInformation] = useGetAccountSettingInformationMutation();
  const [deleteUserPersonalInformation] = useDeleteUserPersonalInformationMutation();

  const [institutes, setInstitutes] = useState<EducationalInstitute[]>([]);
  const [schools, setSchools] = useState<SavedSchool[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EducationalInstitute | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const showError = useCallback(
    (message: string) => showAlert({ title: "Oops", message, style: "error" }),
    [showAlert],
  );

  /** Reload saved schools from the server (gives us the ids needed for deletion). */
  const refreshSchools = useCallback(async (): Promise<SavedSchool[] | null> => {
    if (!userId) return null;
    try {
      const response = await getAccountSettingInformation({ user_id: userId }).unwrap();
      const list: unknown = response?.user_information?.SchoolInformation;
      const next: SavedSchool[] = Array.isArray(list)
        ? list
            .filter((s) => s && s.institute_name)
            .map((s) => ({
              name: s.institute_name as string,
              user_school_info_id: s.id ?? s.user_school_info_id,
            }))
        : [];
      setSchools(next);
      return next;
    } catch (e) {
      showError(errorMessage(e));
      return null;
    }
  }, [userId, getAccountSettingInformation, showError]);

  // load saved schools + the institutes list once
  useEffect(() => {
    if (!userId) return;
    refreshSchools();
    getEducationalInstitutes({ user_id: userId })
      .unwrap()
      .then((res) => setInstitutes(res?.EducationalInstitutes ?? []))
      .catch((e) => showError(errorMessage(e)));
  }, [userId, refreshSchools, getEducationalInstitutes, showError]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || selected) return null;
    return institutes
      .filter((i) => i.institute_name?.toLowerCase().includes(q))
      .slice(0, MAX_SUGGESTIONS);
  }, [query, selected, institutes]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (selected) setSelected(null); // editing after picking clears the pick
  };

  const handlePick = (institute: EducationalInstitute) => {
    setSelected(institute);
    setQuery(institute.institute_name);
  };

  const clearInput = () => {
    setQuery("");
    setSelected(null);
  };

  const handleAdd = async () => {
    if (isSaving || !userId) return;
    if (!selected) {
      showAlert({
        title: "Select School",
        message: "Please search and select a school from the list.",
        style: "warning",
      });
      return;
    }
    if (schools.length >= MAX_SCHOOLS) return;

    // slots are positional: existing[0] → first_school, … new one goes in the next empty slot
    const names = [...schools.map((s) => s.name), selected.institute_name];
    setIsSaving(true);
    try {
      const response = await saveUserPersonalInformation({
        user_id: userId,
        information_type: 2,
        first_school: names[0],
        second_school: names[1],
        third_school: names[2],
      }).unwrap();
      if (response && response.success === false) {
        showError(response.message || GENERIC_ERROR);
        return;
      }
      clearInput();
      const next = await refreshSchools();
      if (!isEditMode && next && next.length >= MAX_SCHOOLS) navigate(NEXT_ROUTE);
    } catch (e) {
      showError(errorMessage(e));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteSchool = async (school: SavedSchool) => {
    if (!userId || !school.user_school_info_id) {
      showError(GENERIC_ERROR);
      return;
    }
    try {
      const response = await deleteUserPersonalInformation({
        user_id: userId,
        information_type: 2,
        user_school_info_id: school.user_school_info_id,
      }).unwrap();
      if (response && response.success === false) {
        showError(response.message || GENERIC_ERROR);
        return;
      }
      await refreshSchools();
    } catch (e) {
      showError(errorMessage(e));
    }
  };

  const confirmDelete = (school: SavedSchool) =>
    showAlert({
      title: "Remove School",
      message: "Are you sure you want to remove this school?",
      icon: "ph:trash-fill",
      style: "error",
      button: "Remove",
      onConfirm: () => deleteSchool(school),
    });

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        title="School Info"
        subtitle="Search and add your schools (up to 3)"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        onSkip={isEditMode ? undefined : () => navigate(NEXT_ROUTE)}
      />

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {schools.map((school, i) => (
          <NumberedEntry
            key={`${school.user_school_info_id ?? "s"}-${i}`}
            index={i + 1}
            name={school.name}
            onDelete={() => confirmDelete(school)}
          />
        ))}

        {schools.length >= MAX_SCHOOLS ? (
          <MaxNotice text="Maximum 3 schools added" />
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
                <Icon icon="ph:graduation-cap-fill" width={22} />
              </Box>
              <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
                <Box
                  component="input"
                  type="text"
                  value={query}
                  placeholder="Search school name…"
                  aria-label="Search school name"
                  autoComplete="off"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    handleQueryChange(e.target.value)
                  }
                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === "Enter") handleAdd();
                  }}
                  sx={{ ...fieldSx, pr: query ? 5 : 1.75 }}
                />
                {query && (
                  <ButtonBase
                    onClick={clearInput}
                    aria-label="Clear"
                    sx={{
                      position: "absolute",
                      right: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      color: C.inkSecondary,
                    }}
                  >
                    <Icon icon="ph:x-circle-fill" width={20} />
                  </ButtonBase>
                )}
              </Box>
            </Box>

            {suggestions && (
              <Box
                sx={{
                  mt: 1.25,
                  borderRadius: "13px",
                  border: `1px solid ${C.line}`,
                  background: C.iosFieldBg,
                  overflow: "hidden",
                }}
              >
                {suggestions.length === 0 ? (
                  <Box
                    sx={{
                      px: 1.75,
                      py: 1.5,
                      fontFamily: tokens.font.sans,
                      fontSize: 14,
                      color: C.inkSecondary,
                    }}
                  >
                    No schools found
                  </Box>
                ) : (
                  suggestions.map((inst, i) => (
                    <ButtonBase
                      key={inst.id}
                      onClick={() => handlePick(inst)}
                      sx={{
                        width: "100%",
                        justifyContent: "flex-start",
                        gap: 1.25,
                        px: 1.75,
                        py: 1.25,
                        textAlign: "left",
                        borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
                        fontFamily: tokens.font.sans,
                        fontSize: 14,
                        color: C.inkPrimary,
                        "&:hover": { background: withAlpha(ORANGE, 0.1) },
                      }}
                    >
                      <Icon
                        icon="ph:graduation-cap"
                        width={16}
                        color={ORANGE}
                        style={{ flexShrink: 0 }}
                      />
                      <Box
                        component="span"
                        sx={{ minWidth: 0, overflowWrap: "anywhere" }}
                      >
                        {inst.institute_name}
                      </Box>
                    </ButtonBase>
                  ))
                )}
              </Box>
            )}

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
                  Add School
                </>
              )}
            </ButtonBase>
          </SectionCard>
        )}
      </Box>

      {!isEditMode && (
        <Box sx={{ mt: 4 }}>
          <OnboardingCTA onClick={() => navigate(NEXT_ROUTE)}>
            {"Continue" + ARROW}
          </OnboardingCTA>
        </Box>
      )}
    </Box>
  );
};

export default School;
