import { NavigationProgress, nprogress } from "@mantine/nprogress";
import { useEffect } from "react";
import { useNavigation } from "react-router";

// A thin bar across the top while the next page loads.
export function PageLoadingBar() {
  const { state } = useNavigation();
  useEffect(() => {
    if (state === "idle") {
      nprogress.complete();
    } else {
      nprogress.start();
    }
  }, [state]);
  return <NavigationProgress size={2} />;
}
