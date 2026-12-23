import { createContext, useCallback, useContext, useState } from "react";

const ACTIVE_CASE_KEY = "forensiq_active_case";
const CaseContext = createContext(null);

function readStoredCase() {
  try {
    const raw = localStorage.getItem(ACTIVE_CASE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function CaseProvider({ children }) {
  const [activeCase, setActiveCaseState] = useState(readStoredCase);

  const setActiveCase = useCallback((caseObj) => {
    if (!caseObj) {
      localStorage.removeItem(ACTIVE_CASE_KEY);
      setActiveCaseState(null);
      return;
    }
    const compact = {
      id: caseObj.id,
      case_number: caseObj.case_number,
      title: caseObj.title,
      status: caseObj.status,
      priority: caseObj.priority,
    };
    localStorage.setItem(ACTIVE_CASE_KEY, JSON.stringify(compact));
    setActiveCaseState(compact);
  }, []);

  const clearActiveCase = useCallback(() => {
    localStorage.removeItem(ACTIVE_CASE_KEY);
    setActiveCaseState(null);
  }, []);

  return (
    <CaseContext.Provider value={{ activeCase, setActiveCase, clearActiveCase }}>
      {children}
    </CaseContext.Provider>
  );
}

export function useCaseContext() {
  const ctx = useContext(CaseContext);
  if (!ctx) {
    throw new Error("useCaseContext must be used inside CaseProvider");
  }
  return ctx;
}
