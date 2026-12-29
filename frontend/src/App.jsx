import { Routes, Route } from 'react-router-dom';
import AuthProvider from './context/AuthProvider';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Registo from './pages/Registo';
import NotFound from './pages/NotFound';

export default function App() {
    return (
        <AuthProvider>
            <Navbar />
            <main className="conteudo">
                <Routes>
                    {/* públicas */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/registo" element={<Registo />} />

                    <Route path="*" element={<NotFound />} />
                </Routes>
            </main>
        </AuthProvider>
    );
}
