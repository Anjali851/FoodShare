import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import AdminPage from './pages/AdminPage';
import FoodBoardPage from './pages/FoodBoardPage';
import LoginPage from './pages/LoginPage';
import {
  fetchCurrentUser,
  registerUnauthorizedHandler,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from './services/api';

const getStoredUser = () => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !rawUser) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      return null;
    }
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

function App() {
  const [user, setUser] = useState(getStoredUser);

  const handleLoginSuccess = (loggedInUser, token) => {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  };

  useEffect(() => {
    registerUnauthorizedHandler(handleLogout);

    // Verify any stored JWT on startup so expired or invalid tokens log out cleanly
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      fetchCurrentUser()
        .then((res) => {
          if (res?.data) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.data));
            setUser(res.data);
          }
        })
        .catch(() => {
          // 401 is handled by the Axios interceptor; ignore transient network errors
        });
    }

    return () => registerUnauthorizedHandler(null);
  }, []);

  const renderPage = () => {
    if (!user) {
      return <LoginPage onLoginSuccess={handleLoginSuccess} />;
    }

    if (user.role === 'admin') {
      return <AdminPage />;
    }

    return <FoodBoardPage user={user} />;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} onLogout={handleLogout} />
      {renderPage()}
    </div>
  );
}

export default App;
