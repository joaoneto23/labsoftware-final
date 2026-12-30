import { Routes, Route, Navigate } from 'react-router-dom';
import AuthProvider from './context/AuthProvider';
import Navbar from './components/Navbar';
import RotaProtegida from './components/RotaProtegida';
import Login from './pages/Login';
import Registo from './pages/Registo';
import EquipamentosList from './pages/EquipamentosList';
import EquipamentoDetail from './pages/EquipamentoDetail';
import EquipamentoForm from './pages/EquipamentoForm';
import MeusEmprestimos from './pages/MeusEmprestimos';
import Painel from './pages/Painel';
import Notificacoes from './pages/Notificacoes';
import Utilizadores from './pages/Utilizadores';
import UtilizadorForm from './pages/UtilizadorForm';
import NotFound from './pages/NotFound';

export default function App() {
    return (
        <AuthProvider>
            <Navbar />
            <main className="conteudo">
                <Routes>
                    <Route path="/" element={<Navigate to="/equipamentos" replace />} />

                    {/* públicas */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/registo" element={<Registo />} />
                    <Route path="/equipamentos" element={<EquipamentosList />} />
                    <Route path="/equipamentos/:id" element={<EquipamentoDetail />} />

                    {/* só ALUNO */}
                    <Route element={<RotaProtegida papel="ALUNO" />}>
                        <Route path="/emprestimos" element={<MeusEmprestimos />} />
                        <Route path="/notificacoes" element={<Notificacoes />} />
                    </Route>

                    {/* só TECNICO */}
                    <Route element={<RotaProtegida papel="TECNICO" />}>
                        <Route path="/painel" element={<Painel />} />
                    </Route>

                    {/* só ADMIN */}
                    <Route element={<RotaProtegida papel="ADMIN" />}>
                        <Route path="/equipamentos/novo" element={<EquipamentoForm />} />
                        <Route path="/utilizadores" element={<Utilizadores />} />
                        <Route path="/utilizadores/novo" element={<UtilizadorForm />} />
                        <Route path="/utilizadores/:id/editar" element={<UtilizadorForm />} />
                        <Route path="/equipamentos/:id/editar" element={<EquipamentoForm />} />
                    </Route>

                    <Route path="*" element={<NotFound />} />
                </Routes>
            </main>
        </AuthProvider>
    );
}
