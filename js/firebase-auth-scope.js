// Keep the existing/default Firebase Auth storage for students and guests.
// Only teacher dashboards use a secondary named app, so their Google sign-in
// cannot replace a bank student's UID in another tab on the same origin.
export const TEACHER_APP_NAME='purplekit-teacher';
export function firebaseAppNameForPath(pathname){
  const path=String(pathname||'').split('?')[0].split('#')[0];
  return /\/(?:rooms|sets|teacher|loadtest)\.html$/i.test(path)
    ? TEACHER_APP_NAME
    : '[DEFAULT]';
}
