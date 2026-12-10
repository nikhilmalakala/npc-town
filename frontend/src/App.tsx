import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./hooks/useToast";
import { useBackendHealth } from "./hooks/useBackendHealth";
import { MainLayout } from "./layouts/MainLayout";
import { OverviewPage } from "./pages/Overview/OverviewPage";
import { CharactersPage } from "./pages/Characters/CharactersPage";
import { CreateCharacterPage } from "./pages/CreateCharacter/CreateCharacterPage";
import { EditCharacterPage } from "./pages/CreateCharacter/EditCharacterPage";
import { CharacterDetailsPage } from "./pages/CharacterDetails/CharacterDetailsPage";
import { MemoryExplorerPage } from "./pages/MemoryExplorer/MemoryExplorerPage";
import { RelationshipsPage } from "./pages/Relationships/RelationshipsPage";
import { SettingsPage } from "./pages/Settings/SettingsPage";
import { NPCChatPage } from "./pages/Chat/NPCChatPage";

const AppRoutes: React.FC = () => {
  const { status, health, error, lastChecked, checkNow } = useBackendHealth();

  return (
    <Routes>
      <Route
        element={
          <MainLayout
            connectionStatus={status}
            backendVersion={health?.version}
            onRefreshHealth={() => void checkNow()}
          />
        }
      >
        <Route path="/" element={<OverviewPage />} />
        <Route path="/npcs" element={<CharactersPage />} />
        <Route path="/create" element={<CreateCharacterPage />} />
        <Route path="/npcs/:npcId" element={<CharacterDetailsPage />} />
        <Route path="/npcs/:npcId/edit" element={<EditCharacterPage />} />
        <Route path="/chat" element={<NPCChatPage />} />
        <Route path="/chat/:npcId" element={<NPCChatPage />} />
        <Route path="/memories" element={<MemoryExplorerPage />} />
        <Route path="/relationships" element={<RelationshipsPage />} />
        <Route
          path="/settings"
          element={
            <SettingsPage
              connectionStatus={status}
              health={health}
              healthError={error}
              lastChecked={lastChecked}
              onRefreshHealth={checkNow}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;

