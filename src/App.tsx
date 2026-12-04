import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { LobbyPage } from "./pages/LobbyPage";
import { RacePage } from "./pages/RacePage";

function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.title =
      pathname === "/race"
        ? "Race in progress · Green Square Grand Prix"
        : "Green Square Grand Prix";
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteEffects />
      <Routes>
        <Route path="/" element={<LobbyPage />} />
        <Route path="/race" element={<RacePage />} />
        <Route path="*" element={<LobbyPage />} />
      </Routes>
    </BrowserRouter>
  );
}
