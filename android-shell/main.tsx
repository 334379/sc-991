import { createRoot } from "react-dom/client";
import { Device } from "@/components/calc/Device";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import "@fontsource/share-tech-mono/400.css";
import "@/styles.css";
import "./apk.css";

createRoot(document.getElementById("app")!).render(<Device />);
