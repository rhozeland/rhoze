import { createRoot } from "react-dom/client";
import PlayEntry from "@/components/home/PlayEntry";

// Homepage island. Only this card loads React on the paper homepage.
const host = document.getElementById("play-entry-root");
if (host) createRoot(host).render(<PlayEntry />);
