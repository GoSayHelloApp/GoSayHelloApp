import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useLogoutMutation } from "./authApi";
import { logout } from "./authSlice";
import { getStartUp } from "../../utils/tokenStorage";

/**
 * Log out like the iOS app (SettingsVC.callLogout): tell the server, then clear the
 * local session and go back to the sign-up screen — even if the server call fails.
 */
export function useLogout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [logoutUser] = useLogoutMutation();
  const [loggingOut, setLoggingOut] = useState(false);

  const doLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const id = getStartUp()?.id;
      if (id) await logoutUser(id).unwrap();
    } catch {
      // iOS logs out locally even when the request fails
    } finally {
      dispatch(logout());
      setLoggingOut(false);
      navigate("/login", { replace: true });
    }
  }, [dispatch, logoutUser, loggingOut, navigate]);

  return { logout: doLogout, loggingOut };
}
