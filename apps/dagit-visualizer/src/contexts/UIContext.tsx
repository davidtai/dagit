import { createContext, useContext, useState } from "react";

interface UIContextType {
  isSidebarOpen: boolean;
  setSidebarOpen: (isOpen: boolean) => void;
  selectedRepoAddress: string | null;
  setSelectedRepoAddress: (address: string | null) => void;
  isTimeFilterPinned: boolean;
  setTimeFilterPinned: (isPinned: boolean) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: React.ReactNode }) {
  // Sidebar State Persistence
  const [isSidebarOpen, setIsSidebarOpenState] = useState<boolean>(() => {
    const stored = localStorage.getItem("dagit.ui.sidebarOpen");
    return stored !== null ? JSON.parse(stored) : true;
  });

  const setSidebarOpen = (isOpen: boolean) => {
    setIsSidebarOpenState(isOpen);
    localStorage.setItem("dagit.ui.sidebarOpen", JSON.stringify(isOpen));
  };

  // Selected Repo Persistence
  const [selectedRepoAddress, setSelectedRepoAddressState] = useState<string | null>(() => {
    return localStorage.getItem("dagit.ui.selectedRepo") || null;
  });

  const setSelectedRepoAddress = (address: string | null) => {
    setSelectedRepoAddressState(address);
    if (address) {
      localStorage.setItem("dagit.ui.selectedRepo", address);
    } else {
      localStorage.removeItem("dagit.ui.selectedRepo");
    }
  };

  // Time Filter Pin State Persistence
  const [isTimeFilterPinned, setIsTimeFilterPinnedState] = useState<boolean>(() => {
    const stored = localStorage.getItem("dagit.ui.timeFilterPinned");
    return stored !== null ? JSON.parse(stored) : false;
  });

  const setTimeFilterPinned = (isPinned: boolean) => {
    setIsTimeFilterPinnedState(isPinned);
    localStorage.setItem("dagit.ui.timeFilterPinned", JSON.stringify(isPinned));
  };

  return (
    <UIContext.Provider
      value={{
        isSidebarOpen,
        setSidebarOpen,
        selectedRepoAddress,
        setSelectedRepoAddress,
        isTimeFilterPinned,
        setTimeFilterPinned,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const context = useContext(UIContext);
  if (context === undefined) {
    throw new Error("useUI must be used within a UIProvider");
  }
  return context;
}
