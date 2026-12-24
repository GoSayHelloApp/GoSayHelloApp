import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppSelector } from "../../redux/store";
import {
  useSaveUserPersonalInformationMutation,
  useGetAccountSettingInformationMutation,
} from "../../services/appconfiguration/configApi";
import { userSelector } from "../../services/auth/authSelectors";
import {
  ORANGE,
  OnboardingCTA,
  OnboardingHeader,
  useOnboardingAlert,
} from "../../components/onboarding/OnboardingKit";
import { listTokens as tokens } from "../events/listTokens";
import { withAlpha } from "../events/invitation/useColorExtraction";

const C = tokens.color;
const GENERIC_ERROR = "Something went wrong. Please try again.";

const OPTIONS: { label: string; icon: string }[] = [
  { label: "High School", icon: "ph:graduation-cap-fill" },
  { label: "Associate", icon: "ph:books-fill" },
  { label: "Undergrad", icon: "ph:book-open-fill" },
  { label: "Bachelor's", icon: "ph:scroll-fill" },
  { label: "Master's", icon: "ph:star-fill" },
  { label: "Doctorate", icon: "ph:crown-fill" },
  { label: "Post Grad", icon: "ph:chart-bar-fill" },
  { label: "Technical", icon: "ph:wrench-fill" },
  { label: "Prefer Not to Say", icon: "ph:hand-palm-fill" },
];

const serverMessage = (e: unknown): string => {
  const anyE = e as { data?: { message?: unknown }; message?: unknown } | null;
  const m = anyE?.data?.message ?? anyE?.message;
  return typeof m === "string" && m.trim() ? m : GENERIC_ERROR;
};

const EducationLevel: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get("mode") === "edit";
  const showAlert = useOnboardingAlert();
  const user = useAppSelector(userSelector);

  const [saveUserPersonalInformation] = useSaveUserPersonalInformationMutation();
  const [getAccountSettingInformation] = useGetAccountSettingInformationMutation();

  // iOS defaults to "High School" unless a saved level matches one of the options
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const prefillDone = useRef(false);

  useEffect(() => {
    if (prefillDone.current || !user?.id) return;
    prefillDone.current = true;
    (async () => {
      try {
        const response = await getAccountSettingInformation({ user_id: user.id }).unwrap();
        const saved = response?.success ? response.user_information?.education_level : null;
        if (typeof saved !== "string") return;
        const idx = OPTIONS.findIndex((o) => o.label === saved);
        if (idx >= 0) setSelectedIndex(idx);
      } catch {
        // Prefill is best-effort; keep the default selection.
      }
    })();
  }, [user?.id, getAccountSettingInformation]);

  const showApiError = (e: unknown) =>
    showAlert({ title: "Oops", message: serverMessage(e), style: "error" });

  const handleSave = async () => {
    if (isSaving) return;
    if (!user?.id) {
      showApiError(null);
      return;
    }
    setIsSaving(true);
    try {
      const response = await saveUserPersonalInformation({
        education_level: OPTIONS[selectedIndex].label,
        information_type: 3,
        user_id: user.id,
      }).unwrap();
      if (!response?.success) {
        showApiError(response);
      } else if (isEditMode) {
        navigate(-1);
      } else {
        navigate("/work");
      }
    } catch (e) {
      showApiError(e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <OnboardingHeader
        title="Education Level"
        subtitle="Select your highest level of education"
        onBack={isEditMode ? () => navigate(-1) : undefined}
        onSkip={isEditMode ? undefined : () => navigate("/work")}
      />

      <Box
        role="radiogroup"
        aria-label="Education level"
        sx={{ display: "flex", flexDirection: "column", gap: 1.25, mb: 3 }}
      >
        {OPTIONS.map((o, i) => {
          const selected = i === selectedIndex;
          return (
            <ButtonBase
              key={o.label}
              role="radio"
              aria-checked={selected}
              onClick={() => setSelectedIndex(i)}
              sx={{
                position: "relative",
                overflow: "hidden",
                width: "100%",
                minHeight: 72,
                px: 2,
                gap: 1.5,
                justifyContent: "flex-start",
                textAlign: "left",
                borderRadius: "16px",
                background: "#241D18",
                // 1px border + 1px inset ring = 2px orange border without layout shift
                border: `1px solid ${selected ? ORANGE : C.line}`,
                boxShadow: selected ? `inset 0 0 0 1px ${ORANGE}` : "none",
                boxSizing: "border-box",
                transition:
                  "transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 160ms ease",
                "&:active": {
                  transform: "scale(0.97)",
                  transition: "transform 90ms ease-out",
                },
                "&:hover": { background: "#2A221C" },
              }}
            >
              {selected && (
                <Box
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 3,
                    background: ORANGE,
                  }}
                />
              )}
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  background: selected ? withAlpha(ORANGE, 0.15) : "rgba(255,255,255,0.06)",
                  color: selected ? ORANGE : C.iosPlaceholder,
                  transition: "background 160ms ease, color 160ms ease",
                }}
              >
                <Icon icon={o.icon} width={20} />
              </Box>
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontFamily: tokens.font.sans,
                  fontSize: 16,
                  fontWeight: selected ? 600 : 400,
                  color: selected ? C.inkPrimary : C.inkSecondary,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {o.label}
              </Box>
              <Box
                sx={{
                  width: 24,
                  height: 24,
                  flexShrink: 0,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  boxSizing: "border-box",
                  border: selected ? "none" : "2px solid rgba(255,255,255,0.28)",
                  background: selected ? ORANGE : "transparent",
                  color: "#FFFFFF",
                }}
              >
                {selected && <Icon icon="ph:check-bold" width={14} />}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>

      <OnboardingCTA onClick={handleSave} loading={isSaving}>
        Save
      </OnboardingCTA>
    </Box>
  );
};

export default EducationLevel;
