import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import NotFound from './pages/NotFound';

export default function App() {
    return (
        <>
            <Navbar />
            <main className="conteudo">
                <Routes>
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </main>
        </>
    );
}
