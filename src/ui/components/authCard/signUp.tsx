import React, { useState } from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { useFormik } from "formik";
import { useDispatch } from "react-redux";
import { signupValidationSchema } from "../../validations/signUpFormValidations";
import { useSignupMutation } from "../../../services/auth/authApi";
import { setUser } from "../../../services/auth/authSlice";
import {
  resolvePostAuthNavigation,
  shouldSkipOnboardingAfterAuth,
} from "../../../utils/ticketPurchaseReturn";
import { listTokens as tokens } from "../../../pages/events/listTokens";
import AuthTextField from "./TextField";
import PasswordField from "./PasswordField";
import AvatarUploader from "./AvatarUploader";
import AccountTypeTabs from "./AccountTypeTabs";
import TermsAndConditions from "./TermsAndConditions";
import AuthButton from "./AuthButton";
import ShakeBox from "./ShakeBox";
import { isValidEmail } from "../../validations/loginFormValidations";
import {
  OnboardingAlertProvider,
  useOnboardingAlert,
} from "../../../components/onboarding/OnboardingKit";

interface SignupFormValues {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  image: File | null;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/gif"];

/** Same order the iOS validator checks fields in (first failing message wins). */
const FIELD_ORDER: (keyof SignupFormValues)[] = ["firstName", "lastName", "email", "password"];

/** Server errors come back as a string, `{ error_messages: [] }`, `{ error }` or `{ message }`. */
const serverMessage = (err: unknown): string => {
  const e = err as { message?: unknown; data?: unknown } | string | undefined;
  const pick = (v: unknown): string | undefined => {
    if (!v) return undefined;
    if (typeof v === "string") return v;
    const o = v as { error_messages?: string[]; error?: string; message?: unknown };
    return o.error_messages?.[0] || o.error || pick(o.message);
  };
  return pick(e) || pick((e as { data?: unknown })?.data) || "Something went wrong. Please try again.";
};

const Signup: React.FC = () => (
  <OnboardingAlertProvider anchorSelector="[data-auth-card]">
    <SignupForm />
  </OnboardingAlertProvider>
);

const SignupForm: React.FC = () => {
  const showAlert = useOnboardingAlert();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState(0);
  const [image, setImage] = useState<string | null>(null);
  const [shake, setShake] = useState({ firstName: 0, lastName: 0, email: 0, password: 0 });
  const [signup, { isLoading }] = useSignupMutation();

  const handleSubmit = (values: SignupFormValues) => {
    const formData = new FormData();
    formData.append("first_name", values.firstName);
    formData.append("last_name", values.lastName);
    formData.append("email", values.email.replace(/\s/g, ""));
    formData.append("password", values.password);
    formData.append("password_confirmation", values.password);
    if (values.image) {
      formData.append("profile_image", values.image);
    }
    formData.append("is_business_profile", accountType === 1 ? "1" : "0");

    signup(formData)
      .unwrap()
      .then((response) => {
        dispatch(setUser(response));
        if (shouldSkipOnboardingAfterAuth()) {
          navigate(resolvePostAuthNavigation(response.UserPreferences));
          return;
        }
        // like iOS: branch on the account type the server saved
        const isBusiness =
          response.is_business_profile !== undefined && response.is_business_profile !== null
            ? Boolean(Number(response.is_business_profile))
            : accountType === 1;
        navigate(isBusiness ? "/business-info" : "/home-town");
      })
      .catch((err) => {
        showAlert({ title: "Sign Up Failed", message: serverMessage(err), style: "error" });
      });
  };

  const formik = useFormik<SignupFormValues>({
    initialValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      image: null,
    },
    validationSchema: signupValidationSchema,
    onSubmit: handleSubmit,
  });

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setAccountType(newValue);
  };

  const handleFileSelected = (file: File) => {
    formik.setFieldTouched("image", true, false);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      showAlert({
        title: "Profile Photo",
        message: "Please choose a JPG, PNG or GIF photo.",
        icon: "ph:user-circle-plus-fill",
        style: "warning",
      });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setImage(reader.result as string);
      formik.setFieldValue("image", file);
      formik.setFieldError("image", undefined);
    };
    reader.readAsDataURL(file);
  };

  // iOS order: photo first, then the first invalid field, each as a popup.
  const handleCreateTapped = async () => {
    if (isLoading) return;
    formik.setTouched({ firstName: true, lastName: true, email: true, password: true, image: true }, false);
    const errors = await formik.validateForm();
    if (!formik.values.image) {
      showAlert({
        title: "Profile Photo",
        message: "Please choose a profile photo to continue.",
        icon: "ph:user-circle-plus-fill",
        style: "warning",
      });
      return;
    }
    const first = FIELD_ORDER.find((k) => errors[k]);
    if (first) {
      // like iOS: every invalid card shakes
      setShake((s) => ({
        firstName: errors.firstName ? s.firstName + 1 : s.firstName,
        lastName: errors.lastName ? s.lastName + 1 : s.lastName,
        email: errors.email ? s.email + 1 : s.email,
        password: errors.password ? s.password + 1 : s.password,
      }));
      showAlert({ title: "Check your details", message: String(errors[first]), style: "warning" });
      return;
    }
    handleSubmit(formik.values);
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        handleCreateTapped();
      }}
    >
      {/* Avatar uploader inside a soft panel */}
      <Box
        sx={{
          background: tokens.color.iosFieldBg,
          borderRadius: "16px",
          py: 2.5,
          mb: 2.5,
        }}
      >
        <AvatarUploader
          imageUrl={image}
          onFileSelected={handleFileSelected}
          error={Boolean(formik.touched.image && formik.errors.image)}
        />
      </Box>

      <AccountTypeTabs
        accountType={accountType}
        onTabChange={handleTabChange}
      />

      <ShakeBox trigger={shake.firstName}>
        <AuthTextField
          label="First name"
          placeholder="First name"
          autoComplete="given-name"
          startAdornment={<Icon icon="ph:user" width={20} />}
          {...formik.getFieldProps("firstName")}
          valid={formik.values.firstName.trim().length > 0}
        />
      </ShakeBox>
      <ShakeBox trigger={shake.lastName}>
        <AuthTextField
          label="Last name"
          placeholder="Last name"
          autoComplete="family-name"
          startAdornment={<Icon icon="ph:user" width={20} />}
          {...formik.getFieldProps("lastName")}
          valid={formik.values.lastName.trim().length > 0}
        />
      </ShakeBox>
      <ShakeBox trigger={shake.email}>
        <AuthTextField
          label="Email address"
          type="email"
          placeholder="Email address"
          autoComplete="email"
          startAdornment={<Icon icon="ph:envelope-simple" width={20} />}
          {...formik.getFieldProps("email")}
          valid={isValidEmail(formik.values.email)}
        />
      </ShakeBox>
      <ShakeBox trigger={shake.password}>
        <PasswordField
          label="Password"
          placeholder="Password (8+ chars)"
          autoComplete="new-password"
          startAdornment={<Icon icon="ph:lock" width={20} />}
          {...formik.getFieldProps("password")}
          valid={formik.values.password.length >= 8}
        />
      </ShakeBox>


      <Box sx={{ mt: 2.5 }}>
        <AuthButton
          type="submit"
          label={isLoading ? "Creating account…" : "Create Account"}
          disabled={isLoading}
        />
      </Box>

      <Box sx={{ mt: 2 }}>
        <TermsAndConditions />
      </Box>
    </Box>
  );
};

export default Signup;
