import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

if (window.innerWidth < 768) {
  const nudgeFloatingWidgets = () => {
    document.querySelectorAll('body > div, body > iframe').forEach((el) => {
      const style = window.getComputedStyle(el);
      if (
        style.position === 'fixed' &&
        parseInt(style.bottom) < 30 &&
        parseInt(style.right) < 60 &&
        !el.id?.includes('root')
      ) {
        (el as HTMLElement).style.setProperty('bottom', '72px', 'important');
      }
    });
  };
  const observer = new MutationObserver(nudgeFloatingWidgets);
  observer.observe(document.body, { childList: true, subtree: false });
  setTimeout(nudgeFloatingWidgets, 1000);
  setTimeout(nudgeFloatingWidgets, 3000);
}
