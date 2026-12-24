import * as Yup from "yup";

// Same rules and wording as the iOS app (ViewModelSignup.swift / Utility.isValidEmail).
const IOS_EMAIL = /^[A-Z0-9a-z._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,64}$/;

export const signupValidationSchema = Yup.object({
    firstName: Yup.string().trim().required("Please enter first name"),
    lastName: Yup.string().trim().required("Please enter last name"),
    email: Yup.string()
        .required("Please enter email first")
        .test("ios-email", "Please enter a valid email address", (v) => !v || IOS_EMAIL.test(v.replace(/\s/g, ""))),
    password: Yup.string()
        .required("Password must contain at least 8 characters")
        .min(8, "Password must contain at least 8 characters"),
    image: Yup.mixed().nullable().required("Please choose a profile photo to continue."),
});
