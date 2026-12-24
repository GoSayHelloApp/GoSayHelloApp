import React, { useState } from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { isValidEmail, validateLogin } from "../../validations/loginFormValidations";
import { useForgotPasswordMutation, useLoginMutation } from "../../../services/auth/authApi";
import { setUser } from "../../../services/auth/authSlice";
import {
  resolvePostAuthNavigation,
  shouldSkipOnboardingAfterAuth,
} from "../../../utils/ticketPurchaseReturn";
import { listTokens as tokens } from "../../../pages/events/listTokens";
import {
  OnboardingAlertProvider,
  toMessage,
  useOnboardingAlert,
} from "../../../components/onboarding/OnboardingKit";
import AuthTextField from "./TextField";
import PasswordField from "./PasswordField";
import AuthButton from "./AuthButton";
import TermsAndConditions from "./TermsAndConditions";
import ShakeBox from "./ShakeBox";

/**
 * "Sign in" tab — matches the iOS SignupVC login section 1:1:
 * Email address + Password cards (green check when valid), right-aligned
 * "Forgot password?" that uses the typed email, "Sign In" button, terms line.
 * All feedback is shown as iOS-style popups; invalid fields shake.
 */
const Login: React.FC = () => (
  <OnboardingAlertProvider anchorSelector="[data-auth-card]">
    <LoginForm />
  </OnboardingAlertProvider>
);

const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const showAlert = useOnboardingAlert();
  const [login, { isLoading }] = useLoginMutation();
  const [forgotPassword, { isLoading: isForgotLoading }] = useForgotPasswordMutation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shake, setShake] = useState({ email: 0, password: 0 });

  const busy = isLoading || isForgotLoading;

  const handleLoginTapped = () => {
    if (busy) return;
    const problem = validateLogin(email, password);
    if (problem) {
      setShake((s) => ({
        email: isValidEmail(email) ? s.email : s.email + 1,
        password: password.length >= 8 ? s.password : s.password + 1,
      }));
      showAlert({ title: "Check your details", message: problem, style: "warning" });
      return;
    }

    login({ email, password })
      .unwrap()
      .then((response) => {
        if ((response as { success?: boolean })?.success === false) {
          showAlert({ title: "Sign In Failed", message: toMessage(response), style: "error" });
          return;
        }
        dispatch(setUser(response));
        // iOS: the very first sign-in runs the onboarding screens
        if (Number(response.login_count) === 1 && !shouldSkipOnboardingAfterAuth()) {
          navigate(Number(response.is_business_profile) ? "/business-info" : "/home-town");
          return;
        }
        // otherwise Interests if fewer than 3 are saved, else the app
        navigate(resolvePostAuthNavigation(response.UserPreferences));
      })
      .catch((err) => {
        showAlert({ title: "Sign In Failed", message: toMessage(err), style: "error" });
      });
  };

  const handleForgotTapped = () => {
    if (busy) return;
    if (!email) {
      showAlert({
        title: "Email Required",
        message: "Please enter your email address first.",
        icon: "ph:envelope-simple-fill",
        style: "warning",
      });
      return;
    }
    if (!isValidEmail(email)) {
      showAlert({
        title: "Invalid Email",
        message: "Please enter a valid email address.",
        icon: "ph:envelope-simple-fill",
        style: "warning",
      });
      return;
    }
    forgotPassword({ email })
      .unwrap()
      .then((res) => {
        if ((res as { success?: boolean })?.success === false) {
          showAlert({ title: "Failed", message: toMessage(res), style: "error" });
          return;
        }
        showAlert({
          title: "Check your inbox",
          message: res?.message || "A reset link has been sent to your email.",
          icon: "ph:envelope-open-fill",
          style: "success",
        });
      })
      .catch((err) => {
        showAlert({ title: "Failed", message: toMessage(err), style: "error" });
      });
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        handleLoginTapped();
      }}
    >
      <ShakeBox trigger={shake.email}>
        <AuthTextField
          label="Email address"
          type="email"
          name="email"
          placeholder="Email address"
          autoComplete="email"
          startAdornment={<Icon icon="ph:envelope-simple" width={20} />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          valid={isValidEmail(email)}
        />
      </ShakeBox>

      <ShakeBox trigger={shake.password}>
        <PasswordField
          label="Password"
          name="password"
          placeholder="Password"
          autoComplete="current-password"
          startAdornment={<Icon icon="ph:lock" width={20} />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          valid={password.length >= 8}
        />
      </ShakeBox>

      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 0.25, mb: 2 }}>
        <Box
          component="button"
          type="button"
          onClick={handleForgotTapped}
          sx={{
            appearance: "none",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            p: 0,
            fontFamily: tokens.font.poppins,
            fontSize: 13,
            fontWeight: 500,
            color: tokens.color.brandOrange,
            outline: "none",
            WebkitTapHighlightColor: "transparent",
            transition: `opacity 200ms ${tokens.motion.swift}`,
            "&:hover, &:focus-visible": { opacity: 0.7 },
          }}
        >
          {isForgotLoading ? "Sending…" : "Forgot password?"}
        </Box>
      </Box>

      <AuthButton type="submit" label={isLoading ? "Signing in…" : "Sign In"} disabled={busy} />

      <Box sx={{ mt: 2 }}>
        <TermsAndConditions />
      </Box>
    </Box>
  );
};

export default Login;
