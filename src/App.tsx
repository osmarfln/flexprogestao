import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { InstallPrompt } from "@/components/InstallPrompt";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppearanceProvider } from "@/hooks/useAppearance";
import { ProtectedRoute } from "@/components/ProtectedRoute";

import Index from "./pages/Index";
import Auth from "./pages/Auth";
import AdminPanel from "./pages/AdminPanel";
import AccessDenied from "./pages/AccessDenied";
import NotFound from "./pages/NotFound";
import FinancialCenter from "./pages/FinancialCenter";
import PagarMensalidade from "./pages/PagarMensalidade";
import UserProfile from "./pages/UserProfile";
import TrialExpired from "./pages/TrialExpired";
import PortfolioSimulator from "./pages/PortfolioSimulator";
import Unsubscribe from "./pages/Unsubscribe";
import Gestao from "./pages/Gestao";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AppearanceProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <InstallPrompt />
        <BrowserRouter>
          <AuthProvider>

          <Routes>
            <Route 
              path="/" 
              element={
                <ProtectedRoute>
                  <Index />
                </ProtectedRoute>
              } 
            />
            <Route path="/auth" element={<Auth />} />
            <Route 
              path="/admin" 
              element={
                <ProtectedRoute>
                  <AdminPanel />
                </ProtectedRoute>
              } 
            />
            <Route path="/access-denied" element={<AccessDenied />} />
            <Route path="/trial-expired" element={<TrialExpired />} />
            <Route 
              path="/financial-center" 
              element={
                <ProtectedRoute>
                  <FinancialCenter />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/pagar-mensalidade" 
              element={
                <ProtectedRoute>
                  <PagarMensalidade />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/perfil" 
              element={
                <ProtectedRoute>
                  <UserProfile />
                </ProtectedRoute>
              } 
            />
            <Route path="/simulador" element={<ProtectedRoute><PortfolioSimulator /></ProtectedRoute>} />
            <Route path="/gestao" element={<ProtectedRoute><Gestao /></ProtectedRoute>} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      </TooltipProvider>
    </AppearanceProvider>
  </QueryClientProvider>
);


export default App;
