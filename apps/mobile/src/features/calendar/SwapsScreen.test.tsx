import { render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SwapsScreen } from "./SwapsScreen";
jest.mock("expo-router", () => ({
 router: { canGoBack: () => false }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({}),
}));
jest.mock("@/ui/Screen", () => ({ Screen: ({children}: {children: React.ReactNode}) => children }));
jest.mock("@/api/client", () => ({
 listDocuments: jest.fn().mockResolvedValue({appliedDocumentId:"plan-one", documents:[{id:"plan-one",title:"Reviewed plan",version:1,rules:{timezone:"Australia/Melbourne"}}]}),
 listSwaps: jest.fn().mockRejectedValue(new Error("Calendar temporarily unavailable.")),
}));
test("an unavailable calendar cannot start a new request even when a plan is loaded", async () => {
 const client = new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 const view = render(<QueryClientProvider client={client}><SwapsScreen /></QueryClientProvider>);
 await screen.findByText("Applied rules: Reviewed plan · version 1");
 await screen.findByText(/Care requests or rules could not be loaded/);
 expect(screen.getByRole("button", {name:"New care request"})).toBeDisabled();
 view.unmount();
 client.clear();
});
