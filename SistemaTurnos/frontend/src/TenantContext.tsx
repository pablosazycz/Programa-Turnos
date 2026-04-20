import React, { createContext, useContext, useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';


interface Tenant {
    id: number;
    nombre: string;
    branding_color: string;
    logo_url: string;
    banner_url: string;
    descripcion: string;
    instagram: string;
    facebook: string;
    sitio_web: string;
    direccion: string;
    dark_mode: boolean;
}

interface TenantContextType {
    tenant: Tenant | null;
    loading: boolean;
}

const TenantContext = createContext<TenantContextType>({ tenant: null, loading: true });

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { slug } = useParams<{ slug: string }>();
    const [tenant, setTenant] = useState<Tenant | null>(null);
    const [loading, setLoading] = useState(true);


    const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

    useEffect(() => {
        if (!slug) {
            setLoading(false);
            return;
        }

        const fetchTenant = async () => {
            setLoading(true);
            try {
                const resp = await fetch(`${API_URL}/comercios/lookup/${slug}`);
                if (resp.ok) {
                    const data = await resp.json();
                    setTenant(data);
                    // Aplicar color de marca globalmente
                    document.documentElement.style.setProperty('--brand-color', data.branding_color || '#6366f1');
                } else {
                    setTenant(null);
                    // Si no existe el comercio, redirigir a 404 o mostrar error
                }
            } catch (err) {
                console.error("Error lookup tenant", err);
            } finally {
                setLoading(false);
            }
        };

        fetchTenant();
    }, [slug]);

    if (loading) return <div className="min-h-screen flex items-center justify-center">Cargando comercio...</div>;
    if (!tenant && slug) return <div className="min-h-screen flex items-center justify-center text-red-500 font-bold text-2xl">404 - Comercio no encontrado</div>;

    return (
        <TenantContext.Provider value={{ tenant, loading }}>
            {children}
        </TenantContext.Provider>
    );
};

export const useTenant = () => useContext(TenantContext);
