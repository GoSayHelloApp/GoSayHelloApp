import React from "react";
import { Navigate, useParams } from "react-router-dom";
import { useSignedInUser } from "../../components/auth/AccountMenu";

/** Old addresses /profile and /user-profile/42: profiles open inside Home now. */
export default function ProfileRedirect() {
  const { userId } = useParams();
  const me = useSignedInUser();
  const id = userId ?? me?.id;
  return <Navigate to={id ? `/nearby?profile=${encodeURIComponent(id)}` : "/nearby"} replace />;
}
