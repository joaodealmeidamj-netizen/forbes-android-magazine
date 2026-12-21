import { Redirect } from "expo-router";

/** An address the app does not have opens the app normally (welcome page or home) instead of an error page. */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
