import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { api } from './api/client';
import DatasetExplorer from './pages/DatasetExplorer';
import BenchmarkRunner from './pages/BenchmarkRunner';
import SelectorAnalysis from './pages/SelectorAnalysis';
import SortingVisualizer from './pages/SortingVisualizer';
import './index.css';

function App() {
  const [serverStatus, setServerStatus] = useState(null);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    api.health()
      .then(data => setServerStatus(data))
      .catch(() => setServerStatus(null));

    const interval = setInterval(() => {
      api.health()
        .then(data => setServerStatus(data))
        .catch(() => setServerStatus(null));
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const isOnline = serverStatus?.status === 'ok';
  const isLight = theme === 'light';

  return (
    <BrowserRouter>
      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-header">
            <h1>Adaptive Sort Selector</h1>
            <div className="subtitle">Algorithm Research Tool</div>
          </div>

          <nav className="sidebar-nav">
            <NavLink to="/" end className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon"></span>
              Dataset Explorer
            </NavLink>
            <NavLink to="/benchmark" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon"></span>
              Benchmark Runner
            </NavLink>
            <NavLink to="/analysis" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon"></span>
              Selector Analysis
            </NavLink>
            <NavLink to="/visualizer" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon"></span>
              Sorting Visualizer
            </NavLink>
          </nav>

          <div className="sidebar-footer">
            <div
              className="theme-toggle"
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              <span className="theme-toggle-label">{isLight ? 'Light' : 'Dark'}</span>
              <div className={`theme-toggle-track ${isLight ? 'active' : ''}`}></div>
            </div>
            <div className="server-status">
              <span className={`status-dot ${isOnline ? '' : 'offline'}`}></span>
              {isOnline ? 'Server Online' : 'Server Offline'}
              {isOnline && serverStatus.ml_model_loaded && (
                <span style={{marginLeft: 'auto', fontSize: '0.7rem', color: 'var(--accent-emerald)'}}>ML Ready</span>
              )}
            </div>
          </div>
        </aside>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<DatasetExplorer />} />
            <Route path="/benchmark" element={<BenchmarkRunner />} />
            <Route path="/analysis" element={<SelectorAnalysis />} />
            <Route path="/visualizer" element={<SortingVisualizer />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
