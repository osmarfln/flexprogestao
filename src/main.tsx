import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary";

// Limpar service workers e caches antigos de forma completa
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(registrations => {
    registrations.forEach(registration => {
      console.log("🧹 Desregistrando service worker:", registration.scope);
      registration.unregister();
    });
  }).catch(err => {
    console.error("❌ Erro ao limpar service workers:", err);
  });

  // Limpar todos os caches
  if ('caches' in window) {
    caches.keys().then(cacheNames => {
      cacheNames.forEach(cacheName => {
        console.log("🗑️ Deletando cache:", cacheName);
        caches.delete(cacheName);
      });
    }).catch(err => {
      console.error("❌ Erro ao limpar caches:", err);
    });
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
