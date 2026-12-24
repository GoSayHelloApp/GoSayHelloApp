import React, { useState } from "react";
import { Box } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import Signup from "../../ui/components/authCard/signUp";
import Login from "../../ui/components/authCard/login";
import AuthLayout from "../../ui/components/authCard/AuthLayout";
import AuthTabs from "../../ui/components/authCard/AuthTabs";
import AuthCardHeader from "../../ui/components/authCard/AuthCardHeader";
import CyclingTagline from "../../ui/components/authCard/CyclingTagline";
import { listTokens as tokens } from "../events/listTokens";

const Auth: React.FC = () => {
  const [searchParams] = useSearchParams();
  // 0 = Create account, 1 = Sign in. Opens on "Create account" like the iOS app;
  // ?signin=1 (or the old ?signup=0) opens straight on "Sign in".
  const [value, setValue] = useState(
    searchParams.get("signin") === "1" || searchParams.get("signup") === "0" ? 1 : 0
  );

  const isSignup = value === 0;

  return (
    <AuthLayout
      headline={
        isSignup ? (
          <>
            Join the{" "}
            <Box component="span" sx={{ color: tokens.color.brandOrange }}>
              room
            </Box>
            .
          </>
        ) : (
          <>
            Where strangers
            <br />
            become{" "}
            <Box component="span" sx={{ color: tokens.color.brandOrange }}>
              stories
            </Box>
            .
          </>
        )
      }
      body={
        <>
          Real people, real places — within a minute's walk. Welcome to
          GoSayHELLO.
        </>
      }
    >
      <AuthCardHeader />
      <AuthTabs
        value={value}
        onChange={(v) => setValue(v)}
        options={["Create account", "Sign in"]}
      />
      <CyclingTagline />
      {isSignup ? <Signup /> : <Login />}
    </AuthLayout>
  );
};

export default Auth;
