import { Routes, Route } from 'react-router-dom';
import UserLayout from './components/UserLayout';
import AdminLayout from './components/AdminLayout';
import HomePage from './pages/user/HomePage';
import TasksPage from './pages/user/TasksPage';
import LeaderboardPage from './pages/user/LeaderboardPage';
import ReferralPage from './pages/user/ReferralPage';
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminCampaigns from './pages/admin/AdminCampaigns';
import AdminTasks from './pages/admin/AdminTasks';

function App() {
  return (
    <Routes>
      <Route path="/" element={<UserLayout />}>
        <Route index element={<HomePage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="referral" element={<ReferralPage />} />
      </Route>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="campaigns" element={<AdminCampaigns />} />
        <Route path="tasks" element={<AdminTasks />} />
      </Route>
    </Routes>
  );
}

export default App;
