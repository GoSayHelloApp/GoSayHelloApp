// Same rules, order and wording as the iOS app (ViewModelLogin.PerformValidation / Utility.chkValidEmail).
export const IOS_EMAIL = /^[A-Z0-9a-z._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,64}$/;

export const isValidEmail = (v: string) => IOS_EMAIL.test(v.replace(/\s/g, ""));

/** Returns the first failing message, or null when the form is OK. */
export function validateLogin(email: string, password: string): string | null {
  if (!email) return "Please enter email first";
  if (!password) return "Please enter password first";
  if (!isValidEmail(email)) return "Please enter valid email";
  if (password.length < 8) return "Please enter a password with at least 8 characters";
  return null;
}
