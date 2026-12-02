import { useState } from "react";
import styles from "./transition.module.css";

// Route fade in CSS: the new page renders immediately (no exit wait) and fades up.
// The first page a visitor lands on is never animated, so server HTML stays visible
// before hydration and does not hold back LCP.
export default function Transition({ routeKey, children }) {
  const [state, setState] = useState({ routeKey, navigated: false });
  if (state.routeKey !== routeKey) setState({ routeKey, navigated: true });
  const navigated = state.navigated || state.routeKey !== routeKey;

  return (
    <div key={routeKey} className={`route-transition${navigated ? ` ${styles.enter}` : ""}`}>
      {children}
    </div>
  );
}
