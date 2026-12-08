import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import Analysis from './pages/Analysis';
import Library from './pages/Library';
import TeamProfile from './pages/TeamProfile';
import PlayerProfile from './pages/PlayerProfile';
import Login from './pages/Login';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppThemeProvider } from './design-system/AppTheme';
import { ProtectedRoute } from './components/ProtectedRoute';
import AdminDashboard from './pages/AdminDashboard';
import SharedAnalysis from './pages/SharedAnalysis';
import FullAnalysisPage from './pages/FullAnalysisPage';
import Home from './pages/Home';
import Account from './pages/Account';
import Guide from './pages/Guide';
import Z14Toaster from './design-system/Z14Toaster';

/** /ver-analise/:id (tela removida) -> editor da mesma analise. */
function ViewAnalysisRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/analysis-complete/saved/${id}` : '/'} replace />;
}

function App() {
  return (
    <AppThemeProvider>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/s/:token" element={<SharedAnalysis />} />

            {/* Home do analista, primeira tela depois do login */}
            <Route path="/" element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            } />

            {/* Rota antiga do assistente "Nova análise": a análise livre agora nasce na Home (botão "+") */}
            <Route path="/nova-analise" element={<Navigate to="/" replace />} />

            <Route path="/biblioteca" element={
              <ProtectedRoute>
                <Library />
              </ProtectedRoute>
            } />

            {/* Menu da conta: guia de ajuda e configurações do usuário */}
            <Route path="/guia" element={
              <ProtectedRoute>
                <Guide />
              </ProtectedRoute>
            } />

            <Route path="/conta" element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            } />

            {/* Perfis: reúnem as análises do usuário sobre um time ou um jogador */}
            <Route path="/time/:ref" element={
              <ProtectedRoute>
                <TeamProfile />
              </ProtectedRoute>
            } />

            <Route path="/jogador/:ref" element={
              <ProtectedRoute>
                <PlayerProfile />
              </ProtectedRoute>
            } />

            {/* A tela de visualizacao saiu (11/2026): links antigos abrem o editor */}
            <Route path="/ver-analise/:id" element={<ViewAnalysisRedirect />} />

            <Route path="/analise" element={
              <ProtectedRoute>
                <Analysis />
              </ProtectedRoute>
            } />

            <Route path="/analise/:id" element={
              <ProtectedRoute>
                <Analysis />
              </ProtectedRoute>
            } />

            <Route path="/analysis/saved/:id" element={
              <ProtectedRoute>
                <Analysis />
              </ProtectedRoute>
            } />

            <Route path="/analysis-complete/saved/:id" element={
              <ProtectedRoute>
                <FullAnalysisPage />
              </ProtectedRoute>
            } />

            {/* Rota antiga: mantida para nao quebrar links salvos */}
            <Route path="/minhas-analises" element={<Navigate to="/biblioteca" replace />} />

            <Route path="/admin" element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            } />

            {/* Catch all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Z14Toaster />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
    </AppThemeProvider>
  );
}

export default App;
