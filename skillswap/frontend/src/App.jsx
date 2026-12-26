import { Navigate, Route, Routes } from 'react-router-dom';
import { authStore } from './api';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Explore from './pages/Explore';
import Matches from './pages/Matches';
import MySkills from './pages/MySkills';
import Requests from './pages/Requests';
import Sessions from './pages/Sessions';
import Messages from './pages/Messages';
import Reviews from './pages/Reviews';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Admin from './pages/Admin';

function Protected({ children, adminOnly = false, studentOnly = false }) {
  if (!authStore.token || !authStore.user) { authStore.clear(); return <Navigate to="/login" replace />; }
  if (adminOnly && authStore.user.role !== 'admin') return <Navigate to="/" replace />;
  if (studentOnly && authStore.user.role === 'admin') return <Navigate to="/admin" replace />;
  return children;
}

const student = (el) => <Protected studentOnly>{el}</Protected>;

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={authStore.user?.role === 'admin' ? <Navigate to="/admin" replace /> : <Dashboard />} />
        <Route path="explore" element={student(<Explore />)} />
        <Route path="matches" element={student(<Matches />)} />
        <Route path="my-skills" element={student(<MySkills />)} />
        <Route path="requests" element={student(<Requests />)} />
        <Route path="sessions" element={student(<Sessions />)} />
        <Route path="messages" element={student(<Messages />)} />
        <Route path="reviews" element={student(<Reviews />)} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<Profile />} />
        <Route path="admin" element={<Protected adminOnly><Admin /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
