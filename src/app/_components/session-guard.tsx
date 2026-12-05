import { useEffect } from "react";

// The app sits behind a login kept by a service in front of it. Once that
// login has run out, what the app asks for in the background is answered
// with a redirect to the login page, which only a load of the page itself
// can follow. An installed app is left open for days, so each time it comes
// back to the front this asks for something small and, if redirected, loads
// the page again: the login is then shown, or passed without a word.
export function SessionGuard() {
  useEffect(() => {
    let checking = false;
    const check = async () => {
      if (document.visibilityState !== "visible" || checking) {
        return;
      }
      checking = true;
      try {
        const response = await fetch(healthPath, {
          redirect: "manual",
          cache: "no-store",
        });
        if (response.type === "opaqueredirect") {
          window.location.reload();
        }
      } catch {
        // Offline: nothing to learn until the next time.
      } finally {
        checking = false;
      }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  return null;
}

const healthPath = "/api/health";
