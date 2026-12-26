/** What is wrong with something typed, in one plain line; undefined when it is fine. The same rules as the API. */
export const emailProblem = (v: string) => (!v.trim() ? 'Type your email.' : /^\S+@\S+\.\S+$/.test(v.trim()) ? undefined : 'This email is not complete. It should look like you@company.com.');
export const newPasswordProblem = (v: string) =>
  v.length < 10 ? 'Use at least 10 characters.' : !/[A-Za-z]/.test(v) ? 'Add a letter.' : !/\d/.test(v) ? 'Add a number.' : undefined;
export const PASSWORD_HELP = 'At least 10 characters, with a letter and a number.';
