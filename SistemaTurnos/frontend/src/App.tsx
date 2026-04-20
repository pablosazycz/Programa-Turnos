import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import PublicBooking from './PublicBooking';
import Login from './Login.tsx';
import AdminDashboard from './AdminDashboard.tsx';
import MasterControl from './MasterControl.tsx';
import Register from './Register.tsx';
import { TenantProvider, useTenant } from './TenantContext';


import { setTenantId } from './api';


interface PrivateRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
}

const PrivateRoute = ({ children, requiredRole }: PrivateRouteProps) => {
  const token = localStorage.getItem('token');
  const userRole = localStorage.getItem('user_role');

  if (!token) return <Navigate to="/login" />;
  if (requiredRole && userRole !== requiredRole) return <Navigate to="/login" />;
  
  return <>{children}</>;
};


const TenantWrapper = ({ children }: { children: React.ReactNode }) => {
  const { tenant } = useTenant();
  useEffect(() => {
    if (tenant) setTenantId(tenant.id);
  }, [tenant]);
  return <>{children}</>;
};




function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<div className="p-10 text-center text-slate-400">Página de inicio global (En construcción)</div>} />
        <Route path="/login" element={<Login />} />
        <Route path="/empezar" element={<Register />} />

        
        {/* Master Control - Debe ir antes de :slug */}
        <Route path="/master-control" element={
          <PrivateRoute requiredRole="superadmin">
             <MasterControl />
          </PrivateRoute>
        } />


        <Route path="/:slug" element={
          <TenantProvider>
            <TenantWrapper>
              <PublicBooking />
            </TenantWrapper>
          </TenantProvider>
        } />

        <Route path="/:slug/admin" element={
          <TenantProvider>
            <TenantWrapper>
              <PrivateRoute>
                <AdminDashboard />
              </PrivateRoute>
            </TenantWrapper>
          </TenantProvider>
        } />
      </Routes>

    </Router>
  );
}


export default App;
