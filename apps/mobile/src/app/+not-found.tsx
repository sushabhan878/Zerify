import { Redirect } from 'expo-router';

/** Unknown links open the start screen, which then picks the right home. */
export default function NotFound() {
  return <Redirect href="/" />;
}
