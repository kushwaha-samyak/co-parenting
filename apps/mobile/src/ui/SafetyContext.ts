import { createContext } from "react";

export const SafetyContext = createContext({ exit: () => {}, help: () => {} });
