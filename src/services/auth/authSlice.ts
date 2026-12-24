import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserLoginResponse, UserSignUpResponse } from '../../models/responseModels/user';
import { UserPreference } from '../../models/responseModels/preferences';
import { setStartUp, updateUserPushNotificationStatus, updateUserPreferences } from '../../utils/tokenStorage';

interface AuthState {
    user: null | UserLoginResponse | UserSignUpResponse;
}

const initialState: AuthState = {
    user: null,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setUser: (state, action: PayloadAction<UserLoginResponse | UserSignUpResponse>) => {
            state.user = action.payload;
            setStartUp(action.payload);
        },
        setUserPreferences: (state, action: PayloadAction<UserPreference[]>) => {
            if (state.user) {
                state.user.UserPreferences = action.payload;
                updateUserPreferences(action.payload);
            }
        },
        updateUserMuteStatus: (state, action: PayloadAction<number>) => {
            if (state.user) {
                state.user.is_mute = action.payload;
                updateUserPushNotificationStatus(action.payload);
            }
        },
        logout: (state) => {
            state.user = null;
            // clear the saved session too, or PrivateRoutes would sign the user straight back in
            sessionStorage.removeItem("user");
            sessionStorage.removeItem("onboardingFlow");
        },
    },
});

export const { setUser, logout, setUserPreferences, updateUserMuteStatus } = authSlice.actions;
export default authSlice.reducer;
