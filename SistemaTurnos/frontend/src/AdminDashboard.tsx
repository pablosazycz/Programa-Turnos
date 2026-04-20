import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, isToday, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { Users, Calendar, Clock, Trash2, LogOut, LayoutDashboard, RefreshCcw, UserPlus, CheckCircle, XCircle, Search, TrendingUp, DollarSign, ChevronDown, MessageCircle, LayoutGrid, List, Edit2 } from 'lucide-react';


import { useTenant } from './TenantContext';



const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

interface TurnoDetallado {
    id: number;
    fechaHora: string;
    estado: string;
    clienteNombre: string;
    clienteTelefono: string;
    servicioNombre: string;
}

const AdminDashboard = () => {
    const { tenant } = useTenant();
    const [turnos, setTurnos] = useState<TurnoDetallado[]>([]);

    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
    const [activeTab, setActiveTab] = useState<'agenda' | 'ajustes' | 'staff' | 'servicios' | 'clientes' | 'metricas'>('agenda');

    const [profesionales, setProfesionales] = useState<any[]>([]);
    const [servicios, setServicios] = useState<any[]>([]);
    const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
    const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
    const [isServiceABMModalOpen, setIsServiceABMModalOpen] = useState(false);

    const [editingProf, setEditingProf] = useState<any>(null);
    const [editingService, setEditingService] = useState<any>(null);
    const [newProfName, setNewProfName] = useState('');
    const [newProfEsp, setNewProfEsp] = useState('');
    const [selectedServices, setSelectedServices] = useState<number[]>([]);
    
    const [newServiceName, setNewServiceName] = useState('');
    const [newServiceDur, setNewServiceDur] = useState('30');
    const [newServicePrice, setNewServicePrice] = useState('0');

    const [clientes, setClientes] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [stats, setStats] = useState<any>(null);
    const [estadoDropdown, setEstadoDropdown] = useState<number | null>(null);


    const [, setConfigs] = useState<{clave: string, valor: string}[]>([]);
    const [waNumber, setWaNumber] = useState('');
    const [apertura, setApertura] = useState('09');
    const [cierre, setCierre] = useState('18');
    const [intervalo, setIntervalo] = useState('30');
    const [saving, setSaving] = useState(false);
    const [brandColor, setBrandColor] = useState(tenant?.branding_color || '#6366f1');
    const [logoUrl, setLogoUrl] = useState(tenant?.logo_url || '');
    const [bannerUrl, setBannerUrl] = useState(tenant?.banner_url || '');
    const [description, setDescription] = useState(tenant?.descripcion || '');
    const [instagram, setInstagram] = useState(tenant?.instagram || '');
    const [facebook, setFacebook] = useState(tenant?.facebook || '');
    const [sitioWeb, setSitioWeb] = useState(tenant?.sitio_web || '');
    const [direccion, setDireccion] = useState(tenant?.direccion || '');
    const [darkMode, setDarkMode] = useState(tenant?.dark_mode || false);


    const navigate = useNavigate();

    const fetchAgenda = async () => {
        setLoading(true);
        const token = localStorage.getItem('token');
        try {
            const response = await fetch(`${API_URL}/admin/agenda`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                }
            });

            if (response.status === 401) {
                localStorage.removeItem('token');
                navigate('/login');
                return;
            }
            const data = await response.json();
            setTurnos(Array.isArray(data) ? data : []);

        } catch (error) {
            console.error('Error fetching agenda:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchConfigs = async () => {
        const token = localStorage.getItem('token');
        try {
            const response = await fetch(`${API_URL}/admin/config`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                }
            });

            const data = await response.json();
            if (Array.isArray(data)) {
                setConfigs(data);
                const wa = data.find((c: any) => c.clave === 'whatsapp_contacto');
                if (wa) setWaNumber(wa.valor);

                const ap = data.find((c: any) => c.clave === 'horario_apertura');
                if (ap) setApertura(ap.valor);
                const ci = data.find((c: any) => c.clave === 'horario_cierre');
                if (ci) setCierre(ci.valor);
                const int = data.find((c: any) => c.clave === 'intervalo_slots');
                if (int) setIntervalo(int.valor);
            }


        } catch (error) {
            console.error('Error fetching configs:', error);
        }
    };

    const fetchStaff = async () => {
        const token = localStorage.getItem('token');
        const [pResp, sResp] = await Promise.all([
            fetch(`${API_URL}/admin/profesionales`, { 
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                } 
            }),
            fetch(`${API_URL}/servicios`, {
                headers: { 'X-Comercio-Id': tenant?.id.toString() || '0' }
            })
        ]);

        const pData = await pResp.json();
        const sData = await sResp.json();
        setProfesionales(Array.isArray(pData) ? pData : []);
        setServicios(Array.isArray(sData) ? sData : []);

    };


    const fetchClientes = async () => {
        const token = localStorage.getItem('token');
        try {
            const response = await fetch(`${API_URL}/admin/clientes`, {
                headers: { 
                    'Authorization': `Bearer ${token}`, 
                    'X-Comercio-Id': tenant?.id.toString() || '0' 
                }
            });
            const data = await response.json();

            setClientes(Array.isArray(data) ? data : []);
        } catch (error) { console.error(error); }
    };

    const fetchStats = async () => {
        const token = localStorage.getItem('token');
        try {
            const response = await fetch(`${API_URL}/admin/stats`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                }
            });
            if (response.ok) setStats(await response.json());
        } catch (error) { console.error(error); }
    };

    useEffect(() => {
        fetchAgenda();
        fetchConfigs();
        fetchStaff();
        fetchClientes();
        fetchStats();
    }, []);



    const handleUpdateConfig = async (clave: string, valor: string) => {
        setSaving(true);
        const token = localStorage.getItem('token');
        try {
            await fetch(`${API_URL}/admin/config`, {
                method: 'PUT',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                },
                body: JSON.stringify({ clave, valor })
            });

            alert('Configuración actualizada');
        } catch (error) {
            alert('Error al actualizar');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = async (id: number) => {
        if (!confirm('¿Estás seguro de que quieres cancelar este turno?')) return;
        const token = localStorage.getItem('token');
        try {
            const response = await fetch(`${API_URL}/admin/turnos/${id}`, {
                method: 'DELETE',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                }
            });

            if (response.ok) {
                setTurnos(turnos.filter(t => t.id !== id));
            }
        } catch (error) {
            console.error('Error canceling turno:', error);
        }
    };

    const handleEstado = async (id: number, nuevoEstado: string) => {
        const token = localStorage.getItem('token');
        try {
            await fetch(`${API_URL}/admin/turnos/${id}/estado`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                },
                body: JSON.stringify({ estado: nuevoEstado })
            });
            setTurnos(prev => prev.map(t => t.id === id ? { ...t, estado: nuevoEstado } : t));
            setEstadoDropdown(null);
        } catch { console.error('Error al cambiar estado'); }
    };

    const handleWhatsApp = (turno: any) => {
        const telefono = turno.clienteTelefono || turno.clientetelefono;
        if (!telefono) return alert('El cliente no tiene teléfono registrado.');
        
        let wsNumber = telefono.replace(/\D/g, '');
        if (!wsNumber.startsWith('54')) wsNumber = '549' + wsNumber; 

        const fh = turno.fechaHora || turno.fechahora;
        const fecha = fh ? format(parseISO(fh), "EEEE d 'de' MMMM", { locale: es }) : '';
        const hora = fh ? format(parseISO(fh), 'HH:mm') : '';
        const serv = turno.servicioNombre || turno.servicionombre;

        const url = `https://wa.me/${wsNumber}?text=Hola%20${turno.clienteNombre || turno.clientenombre},%20te%20recordamos%20tu%20turno%20en%20*${tenant?.nombre || 'nuestro local'}*%20para%20${serv}%20el%20*${fecha}*%20a%20las%20*${hora}hs*.`;
        window.open(url, '_blank');
    };

    const handleSaveProf = async () => {
        const token = localStorage.getItem('token');
        const p = { 
            id: editingProf?.id || 0, 
            nombre: newProfName, 
            especialidad: newProfEsp, 
            activo: editingProf ? editingProf.activo : true 
        };

        const method = editingProf ? 'PUT' : 'POST';

        await fetch(`${API_URL}/admin/profesionales`, {
            method,
            headers: { 
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json',
                'X-Comercio-Id': tenant?.id.toString() || '0'
            },
            body: JSON.stringify(p)
        });

        setIsStaffModalOpen(false);
        fetchStaff();
    };

    const handleDeleteProf = async (id: number) => {
        if (!confirm('¿Estás seguro de que quieres eliminar a este profesional?')) return;
        const token = localStorage.getItem('token');
        try {
            await fetch(`${API_URL}/admin/profesionales/${id}`, {
                method: 'DELETE',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'X-Comercio-Id': tenant?.id.toString() || '0'
                }
            });
            fetchStaff();
        } catch (error) {
            console.error('Error deleting profesional:', error);
        }
    };

    const handleAssignServices = async () => {
        const token = localStorage.getItem('token');
        await fetch(`${API_URL}/admin/profesionales/${editingProf.id}/servicios`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json' ,
                'X-Comercio-Id': tenant?.id.toString() || '0'
            },
            body: JSON.stringify(selectedServices)
        });

        setIsServiceModalOpen(false);
        fetchStaff();
    };

    const handleSaveService = async () => {
        const token = localStorage.getItem('token');
        const s = { 
            id: editingService?.id || 0,
            nombre: newServiceName, 
            duracionMinutos: parseInt(newServiceDur), 
            precio: parseFloat(newServicePrice) 
        };
        
        const method = editingService ? 'PUT' : 'POST';

        await fetch(`${API_URL}/admin/servicios`, {
            method,
            headers: { 
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json',
                'X-Comercio-Id': tenant?.id.toString() || '0'
            },
            body: JSON.stringify(s)
        });

        setIsServiceABMModalOpen(false);
        setNewServiceName('');
        fetchStaff();
    };

    const handleDeleteService = async (id: number) => {
        if (!confirm('¿Borrar servicio?')) return;
        const token = localStorage.getItem('token');
        await fetch(`${API_URL}/admin/servicios/${id}`, {
            method: 'DELETE',
            headers: { 
                'Authorization': `Bearer ${token}`,
                'X-Comercio-Id': tenant?.id.toString() || '0'
            }
        });

        fetchStaff();
    };


    const handleLogout = () => {

        localStorage.removeItem('token');
        navigate('/login');
    };

    // Estadísticas
    const turnosHoy = turnos.filter(t => t.fechaHora && isToday(parseISO(t.fechaHora))).length;
    const proximoTurno = turnos
        .filter(t => t.fechaHora && parseISO(t.fechaHora) > new Date())
        .sort((a,b) => parseISO(a.fechaHora).getTime() - parseISO(b.fechaHora).getTime())[0];


    return (
        <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
            {/* Sidebar / Sidebar Mobile Top Bar */}
            <aside className="w-full md:w-64 bg-slate-900 text-white md:min-h-screen flex flex-col">
                <div className="p-6 flex items-center gap-3 border-b border-slate-800">
                    <div className="bg-teal-500 p-2 rounded-lg">
                        <LayoutDashboard className="w-6 h-6" />
                    </div>
                    <span className="font-bold text-lg tracking-tight">AdminPanel</span>
                </div>
                
                <nav className="flex-grow p-4 space-y-2">
                    <button 
                        onClick={() => setActiveTab('agenda')}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${
                            activeTab === 'agenda' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800'
                        }`}
                    >
                        <Calendar className="w-5 h-5" /> Agenda
                    </button>
                    <button 
                         onClick={() => setActiveTab('ajustes')}
                         className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${
                            activeTab === 'ajustes' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800'
                        }`}
                    >
                        <Clock className="w-5 h-5" /> Ajustes
                    </button>
                    <button 
                         onClick={() => setActiveTab('staff')}
                         className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${
                            activeTab === 'staff' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800'
                        }`}
                    >
                        <Users className="w-5 h-5" /> Staff
                    </button>
                    <button 
                         onClick={() => setActiveTab('servicios')}
                         className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${
                            activeTab === 'servicios' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800'
                        }`}
                    >
                        <RefreshCcw className="w-5 h-5" /> Servicios
                    </button>


                    <button 
                        onClick={() => setActiveTab('clientes')}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${activeTab === 'clientes' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
                    >
                        <Users className="w-5 h-5" /> Clientes
                    </button>
                    <button 
                        onClick={() => setActiveTab('metricas')}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${
                            activeTab === 'metricas' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800'
                        }`}
                    >
                        <TrendingUp className="w-5 h-5" /> Métricas
                    </button>

                </nav>

                <div className="p-4 border-t border-slate-800">
                    <button 
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl transition font-medium"
                    >
                        <LogOut className="w-5 h-5" /> Cerrar Sesión
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-grow p-6 md:p-10">
                <header className="flex justify-between items-center mb-10">
                    <div>
                        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Gestión de Agenda</h1>
                        <p className="text-slate-500 mt-1">Monitoreo y administración de turnos en tiempo real.</p>
                    </div>
                    <button 
                        onClick={fetchAgenda}
                        className="p-3 bg-white border border-slate-200 rounded-full shadow-sm hover:shadow transition text-slate-600"
                    >
                        <RefreshCcw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </header>

                {activeTab === 'agenda' ? (
                    <>
                        {/* Dashboard Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-5">
                                <div className="bg-teal-50 p-4 rounded-xl">
                                    <Calendar className="w-8 h-8 text-teal-600" />
                                </div>
                                <div>
                                    <p className="text-slate-500 text-sm font-medium uppercase tracking-wider">Turnos para hoy</p>
                                    <h3 className="text-3xl font-black text-slate-900">{turnosHoy}</h3>
                                </div>
                            </div>

                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-5">
                                <div className="bg-blue-50 p-4 rounded-xl">
                                    <Users className="w-8 h-8 text-blue-600" />
                                </div>
                                <div className="overflow-hidden">
                                    <p className="text-slate-500 text-sm font-medium uppercase tracking-wider">Próximo Cliente</p>
                                    <h3 className="text-xl font-bold text-slate-900 truncate">
                                        {proximoTurno ? proximoTurno.clienteNombre : 'No hay más turnos'}
                                    </h3>
                                    {proximoTurno && proximoTurno.fechaHora && (
                                        <p className="text-sm text-blue-600 font-medium">
                                            A las {format(parseISO(proximoTurno.fechaHora), 'HH:mm')} hs
                                        </p>
                                    )}

                                </div>
                            </div>
                        </div>

                        {/* Turnos View */}
                        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">Agenda Activa</h2>
                                    <span className="text-slate-500 text-sm">Total: {turnos.length}</span>
                                </div>
                                <div className="flex bg-slate-200 p-1 rounded-xl">
                                    <button 
                                        onClick={() => setViewMode('list')}
                                        className={`px-4 py-1.5 flex items-center gap-2 rounded-lg text-sm font-bold transition ${viewMode === 'list' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        <List className="w-4 h-4" /> Lista
                                    </button>
                                    <button 
                                        onClick={() => setViewMode('calendar')}
                                        className={`px-4 py-1.5 flex items-center gap-2 rounded-lg text-sm font-bold transition ${viewMode === 'calendar' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        <LayoutGrid className="w-4 h-4" /> Calendario
                                    </button>
                                </div>
                            </div>
                            
                            {viewMode === 'calendar' ? (
                                <div className="p-6 overflow-x-auto">
                                    <div className="min-w-[800px] border border-slate-200 rounded-xl overflow-hidden grid grid-cols-7 text-center">
                                        {[0,1,2,3,4,5,6].map(offset => {
                                            const d = new Date();
                                            d.setDate(d.getDate() + offset);
                                            const dayTurnos = turnos.filter(t => {
                                                const fh = t.fechaHora || (t as any).fechahora;
                                                return fh && new Date(fh).toDateString() === d.toDateString();
                                            });
                                            
                                            return (
                                                <div key={offset} className={`border-r border-slate-200 last:border-0 min-h-[300px] ${offset === 0 ? 'bg-indigo-50/30' : ''}`}>
                                                    <div className={`p-3 border-b border-slate-200 ${offset === 0 ? 'bg-indigo-100/50 text-indigo-900' : 'bg-slate-50 text-slate-700'}`}>
                                                        <div className="font-bold uppercase text-[10px] tracking-widest">{format(d, 'EEEE', { locale: es })}</div>
                                                        <div className="text-xl font-black">{format(d, 'dd')}</div>
                                                    </div>
                                                    <div className="p-2 space-y-2">
                                                        {dayTurnos.length === 0 ? (
                                                            <div className="text-[10px] text-slate-400 font-bold uppercase py-4">Libre</div>
                                                        ) : (
                                                            dayTurnos.map(t => {
                                                                const fh = t.fechaHora || (t as any).fechahora;
                                                                return (
                                                                    <div key={t.id} onClick={() => setViewMode('list')} className="cursor-pointer text-left p-2 rounded-lg text-xs border border-slate-200 hover:border-indigo-400 bg-white hover:shadow-md transition">
                                                                        <div className="font-black text-indigo-600 mb-0.5">{fh ? format(parseISO(fh), 'HH:mm') : ''}</div>
                                                                        <div className="font-bold text-slate-800 line-clamp-1">{t.clienteNombre || (t as any).clientenombre}</div>
                                                                        <div className="text-[10px] text-slate-500 truncate">{t.servicioNombre || (t as any).servicionombre}</div>
                                                                    </div>
                                                                )
                                                            })
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-widest font-bold">
                                        <tr>
                                            <th className="px-6 py-4">Fecha y Hora</th>
                                            <th className="px-6 py-4">Cliente</th>
                                            <th className="px-6 py-4">Servicio</th>
                                            <th className="px-6 py-4">Estado</th>
                                            <th className="px-6 py-4 text-center">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {loading ? (
                                            Array.from({ length: 5 }).map((_, i) => (
                                                <tr key={i} className="animate-pulse">
                                                    <td colSpan={5} className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                                                </tr>
                                            ))
                                        ) : turnos.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No hay turnos registrados aún.</td>
                                            </tr>
                                        ) : (
                                            turnos.map((t: any) => {
                                                const fh = t.fechaHora || t.fechahora;
                                                return (
                                                    <tr key={t.id} className="hover:bg-slate-50/50 transition">
                                                        <td className="px-6 py-4">
                                                            <div className="font-bold text-slate-900">{fh ? format(parseISO(fh), 'dd MMMM', { locale: es }) : 'N/A'}</div>
                                                            <div className="text-slate-500 flex items-center gap-1 text-xs">
                                                                <Clock className="w-3 h-3" /> {fh ? format(parseISO(fh), 'HH:mm') : '--:--'} hs
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="font-medium text-slate-800">{t.clienteNombre || t.clientenombre}</div>
                                                            <div className="text-xs text-slate-500">{t.clienteTelefono || t.clientetelefono}</div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-xs font-medium">
                                                                {t.servicioNombre || t.servicionombre}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 relative">
                                                            <div className="relative inline-block">
                                                                <button
                                                                    onClick={() => setEstadoDropdown(estadoDropdown === t.id ? null : t.id)}
                                                                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition ${
                                                                        t.estado === 'Pendiente' ? 'bg-yellow-50 text-yellow-600 hover:bg-yellow-100' :
                                                                        t.estado === 'Confirmado' ? 'bg-blue-50 text-blue-600 hover:bg-blue-100' :
                                                                        t.estado === 'Atendido' ? 'bg-green-50 text-green-600 hover:bg-green-100' :
                                                                        t.estado === 'Cancelado' ? 'bg-red-50 text-red-500 hover:bg-red-100' :
                                                                        'bg-slate-100 text-slate-500'
                                                                    }`}
                                                                >
                                                                    {t.estado} <ChevronDown className="w-3 h-3" />
                                                                </button>
                                                                {estadoDropdown === t.id && (
                                                                    <div className="absolute top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 overflow-hidden min-w-[140px]">
                                                                        {['Pendiente','Confirmado','Atendido','Cancelado'].map(e => (
                                                                            <button
                                                                                key={e}
                                                                                onClick={() => handleEstado(t.id, e)}
                                                                                className={`w-full text-left px-4 py-2.5 text-xs font-bold hover:bg-slate-50 transition ${
                                                                                    t.estado === e ? 'text-indigo-600 bg-indigo-50/60' : 'text-slate-700'
                                                                                }`}
                                                                            >
                                                                                {e}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <div className="flex items-center justify-center gap-2">
                                                                <button 
                                                                    onClick={() => handleWhatsApp(t)}
                                                                    className="p-2 text-green-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition"
                                                                    title="Enviar recordatorio WhatsApp"
                                                                >
                                                                    <MessageCircle className="w-5 h-5" />
                                                                </button>
                                                                <button 
                                                                    onClick={() => handleCancel(t.id)}
                                                                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                                    title="Eliminar Turno"
                                                                >
                                                                    <Trash2 className="w-5 h-5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })

                                        )}
                                    </tbody>
                                </table>
                            </div>
                            )}
                        </section>
                    </>
                ) : activeTab === 'staff' ? (
                    <section className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">Equipo de Profesionales</h2>
                                <p className="text-slate-500 text-sm">Gestioná tu staff y sus especialidades.</p>
                            </div>
                            <button 
                                onClick={() => { setEditingProf(null); setNewProfName(''); setNewProfEsp(''); setIsStaffModalOpen(true); }}
                                className="bg-teal-600 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-teal-700 transition font-bold shadow-lg shadow-teal-600/20"
                            >
                                <UserPlus className="w-5 h-5" /> Nuevo Profesional
                            </button>
                        </div>


                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {profesionales.map(p => (
                                <div key={p.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 group hover:border-teal-200 transition-all">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="bg-slate-100 p-3 rounded-full group-hover:bg-teal-50 group-hover:text-teal-600 transition-colors">
                                            <Users className="w-6 h-6" />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {p.activo ? (
                                                <span className="flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-full text-[10px] uppercase">
                                                    <CheckCircle className="w-3 h-3" /> Activo
                                                </span>
                                            ) : (
                                                <span className="flex items-center gap-1 text-xs font-bold text-red-500 bg-red-50 px-2 py-1 rounded-full text-[10px] uppercase">
                                                    <XCircle className="w-3 h-3" /> Inactivo
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900">{p.nombre}</h3>
                                    <p className="text-slate-500 text-sm font-medium">{p.especialidad}</p>
                                    
                                    <div className="mt-8 pt-6 border-t border-slate-50 flex gap-2">
                                        <button 
                                            onClick={() => { setEditingProf(p); setSelectedServices([]); setIsServiceModalOpen(true); }}
                                            className="flex-grow bg-slate-900 text-white py-2.5 rounded-xl font-bold text-xs hover:bg-slate-800 transition uppercase tracking-wider"
                                        >
                                            Asignar Servicios
                                        </button>
                                        <button 
                                            onClick={() => { 
                                                setEditingProf(p); 
                                                setNewProfName(p.nombre); 
                                                setNewProfEsp(p.especialidad); 
                                                setIsStaffModalOpen(true); 
                                            }}
                                            className="p-2.5 border border-slate-200 rounded-xl text-slate-400 hover:text-indigo-600 hover:border-indigo-600 transition bg-white"
                                        >
                                            <Edit2 className="w-5 h-5" />
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteProf(p.id)}
                                            className="p-2.5 border border-slate-200 rounded-xl text-slate-400 hover:text-red-600 hover:border-red-600 transition bg-white"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>

                                </div>
                            ))}
                            {profesionales.length === 0 && (
                                <div className="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
                                    <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                    <p className="text-slate-400 font-medium italic">No hay profesionales registrados.</p>
                                </div>
                            )}
                        </div>
                    </section>
                ) : activeTab === 'servicios' ? (
                    <section className="space-y-6">
                         <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">Catálogo de Servicios</h2>
                                <p className="text-slate-500 text-sm">Definí duración y precios para tu agenda.</p>
                            </div>
                            <button 
                                onClick={() => { setNewServiceName(''); setIsServiceABMModalOpen(true); }}
                                className="bg-blue-600 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-blue-700 transition font-bold shadow-lg shadow-blue-600/20"
                            >
                                <RefreshCcw className="w-5 h-5" /> Nuevo Servicio
                            </button>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                             <table className="w-full text-left">
                                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-widest font-bold">
                                    <tr>
                                        <th className="px-6 py-4">Servicio</th>
                                        <th className="px-6 py-4">Duración</th>
                                        <th className="px-6 py-4">Precio</th>
                                        <th className="px-6 py-4 text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {servicios.map(s => (
                                        <tr key={s.id} className="hover:bg-slate-50 transition">
                                            <td className="px-6 py-4 font-bold text-slate-900">{s.nombre}</td>
                                            <td className="px-6 py-4 text-slate-500">{s.duracionMinutos} min</td>
                                            <td className="px-6 py-4 text-slate-900 font-medium">${s.precio}</td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button 
                                                        onClick={() => { 
                                                            setEditingService(s); 
                                                            setNewServiceName(s.nombre); 
                                                            setNewServiceDur(s.duracionMinutos.toString()); 
                                                            setNewServicePrice(s.precio.toString()); 
                                                            setIsServiceABMModalOpen(true); 
                                                        }} 
                                                        className="text-indigo-400 hover:text-indigo-600 p-2"
                                                    >
                                                        <Edit2 className="w-5 h-5" />
                                                    </button>
                                                    <button onClick={() => handleDeleteService(s.id)} className="text-red-400 hover:text-red-600 p-2">
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {servicios.length === 0 && (
                                        <tr><td colSpan={4} className="p-8 text-center text-slate-400 italic">No hay servicios creados.</td></tr>
                                    )}
                                </tbody>
                             </table>
                        </div>
                    </section>
                ) : activeTab === 'clientes' ? (

                    <div className="bg-white rounded-3xl border-2 border-slate-100 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Base de Datos de Clientes</h2>
                                <p className="text-slate-500 font-medium italic">Fichas de contacto y notas personalizadas.</p>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                    type="text" 
                                    placeholder="Buscar por DNI o Nombre..." 
                                    className="pl-12 pr-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl outline-none focus:border-indigo-500 transition-all text-sm w-full md:w-80 font-medium"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-100 text-slate-400">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest pl-10">DNI / Registro</th>
                                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Información de Contacto</th>
                                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Notas del Profesional</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {clientes.filter(c => (c.dni?.includes(searchTerm) || c.nombre?.toLowerCase().includes(searchTerm.toLowerCase()))).map(c => (
                                        <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full bg-slate-300 group-hover:bg-indigo-500 transition-colors"></div>
                                                    <span className="font-mono text-sm text-slate-600 font-bold">{c.dni || 'N/A'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{c.nombre}</div>
                                                <div className="text-xs text-slate-400 font-bold">{c.telefono}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <input 
                                                    type="text" 
                                                    className="bg-transparent border-b border-transparent focus:border-indigo-400 outline-none w-full text-sm italic py-1 text-slate-500"
                                                    placeholder="Agregar nota (ej: alergia, tintura usada)..."
                                                    defaultValue={c.notas}
                                                    onBlur={async (e) => {
                                                        const token = localStorage.getItem('token');
                                                        await fetch(`${API_URL}/admin/clientes/${c.id}/notas`, {
                                                            method: 'PUT',
                                                            headers: { 
                                                                'Authorization': `Bearer ${token}`, 
                                                                'Content-Type': 'application/json', 
                                                                'X-Comercio-Id': tenant?.id.toString() || '0' 
                                                            },
                                                            body: JSON.stringify({ notas: e.target.value })
                                                        });
                                                    }}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                    {clientes.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="px-6 py-20 text-center text-slate-300 italic font-bold text-lg">No hay clientes registrados en este comercio.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                ) : activeTab === 'metricas' ? (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="p-8 bg-white border border-slate-100 rounded-3xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Métricas y Rendimiento</h2>
                                <p className="text-slate-500 font-medium italic">Análisis de la actividad general de tu negocio.</p>
                            </div>
                            <button onClick={fetchStats} className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition">
                                <RefreshCcw className="w-4 h-4" /> Actualizar
                            </button>
                        </div>

                        {stats ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
                                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Ingresos del Mes</p>
                                    <div className="flex items-end justify-between mt-auto">
                                        <h4 className="text-3xl font-black text-teal-600">${stats.ingresosMes}</h4>
                                        <DollarSign className="w-8 h-8 text-teal-100" />
                                    </div>
                                </div>
                                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
                                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Turnos Hoy</p>
                                    <div className="flex items-end justify-between mt-auto">
                                        <h4 className="text-3xl font-black text-indigo-600">{stats.turnosHoy}</h4>
                                        <Calendar className="w-8 h-8 text-indigo-100" />
                                    </div>
                                </div>
                                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
                                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Turnos este Mes</p>
                                    <div className="flex items-end justify-between mt-auto">
                                        <h4 className="text-3xl font-black text-blue-600">{stats.turnosMes}</h4>
                                        <TrendingUp className="w-8 h-8 text-blue-100" />
                                    </div>
                                </div>
                                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
                                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Total Clientes</p>
                                    <div className="flex items-end justify-between mt-auto">
                                        <h4 className="text-3xl font-black text-pink-600">{stats.totalClientes}</h4>
                                        <Users className="w-8 h-8 text-pink-100" />
                                    </div>
                                </div>

                                {/* Top Servicios */}
                                <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                                    <h3 className="font-bold text-slate-900 mb-4">Servicios más solicitados</h3>
                                    <div className="space-y-4">
                                        {stats.serviciosTop?.map((s: any, i: number) => (
                                            <div key={i} className="flex items-center justify-between">
                                                <span className="font-medium text-slate-700">{s.nombre}</span>
                                                <div className="flex items-center gap-3">
                                                    <div className="h-2 bg-indigo-100 rounded-full w-32 overflow-hidden">
                                                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${Math.min(100, (s.cantidad / (stats.serviciosTop[0]?.cantidad || 1)) * 100)}%` }}></div>
                                                    </div>
                                                    <span className="font-bold text-indigo-600 w-8 text-right">{s.cantidad}</span>
                                                </div>
                                            </div>
                                        ))}
                                        {stats.serviciosTop?.length === 0 && <p className="text-slate-400 italic text-sm">No hay suficientes datos aún.</p>}
                                    </div>
                                </div>

                                {/* Distribución de Estados */}
                                <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                                    <h3 className="font-bold text-slate-900 mb-4">Distribución por Estado</h3>
                                    <div className="space-y-3">
                                        {stats.turnosPorEstado?.map((e: any, i: number) => (
                                            <div key={i} className="flex items-center justify-between">
                                                <span className={`px-2 py-1 rounded text-xs font-bold ${
                                                    e.estado === 'Pendiente' ? 'bg-yellow-50 text-yellow-600' :
                                                    e.estado === 'Confirmado' ? 'bg-blue-50 text-blue-600' :
                                                    e.estado === 'Atendido' ? 'bg-green-50 text-green-600' :
                                                    e.estado === 'Cancelado' ? 'bg-red-50 text-red-500' :
                                                    'bg-slate-50 text-slate-600'
                                                }`}>{e.estado}</span>
                                                <span className="font-bold text-slate-600">{e.cantidad} turnos</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="p-12 text-center text-slate-400 font-medium">Cargando métricas...</div>
                        )}
                    </div>

                ) : (

                    <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 max-w-2xl">

                        <h2 className="text-xl font-bold text-slate-900 mb-6 pb-2 border-b border-slate-100">Ajustes del Negocio</h2>
                        
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">WhatsApp de Contacto (Formato Internacional)</label>
                                <div className="flex gap-3">
                                    <input 
                                        type="text" 
                                        value={waNumber}
                                        onChange={(e) => setWaNumber(e.target.value.replace(/\D/g, ''))}
                                        placeholder="Ej: 5491100000000"
                                        className="flex-grow px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition"
                                    />
                                    <button 
                                        onClick={() => handleUpdateConfig('whatsapp_contacto', waNumber)}
                                        disabled={saving || waNumber.length < 10}
                                        className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition disabled:opacity-50"
                                    >
                                        {saving ? 'Guardando...' : 'Guardar'}
                                    </button>
                                </div>
                                <p className="text-xs text-slate-400 mt-2 italic">
                                    Este número se usará para el botón de contacto en la página de reservas.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Hora de Apertura</label>
                                    <div className="flex gap-2">
                                        <input type="number" min="0" max="23" value={apertura} onChange={e => setApertura(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none" />
                                        <button onClick={() => handleUpdateConfig('horario_apertura', apertura)} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm">OK</button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Hora de Cierre</label>
                                    <div className="flex gap-2">
                                        <input type="number" min="0" max="23" value={cierre} onChange={e => setCierre(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none" />
                                        <button onClick={() => handleUpdateConfig('horario_cierre', cierre)} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm">OK</button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Intervalo entre Turnos (minutos)</label>
                                    <div className="flex gap-2">
                                        <select value={intervalo} onChange={e => setIntervalo(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none">
                                            <option value="15">15 min</option>
                                            <option value="30">30 min</option>
                                            <option value="45">45 min</option>
                                            <option value="60">60 min</option>
                                        </select>
                                        <button onClick={() => handleUpdateConfig('intervalo_slots', intervalo)} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm">OK</button>
                                    </div>
                                </div>
                            </div>

                            {/* Color Picker de Branding */}
                            <div className="border-t border-slate-100 pt-6 mt-6">
                                <h3 className="text-lg font-bold text-slate-900 mb-4">Identidad Visual</h3>
                                <label className="block text-sm font-semibold text-slate-700 mb-3">Color de Marca</label>
                                <div className="flex items-center gap-6">
                                    <div className="relative">
                                        <input 
                                            type="color" 
                                            value={brandColor} 
                                            onChange={(e) => {
                                                setBrandColor(e.target.value);
                                                document.documentElement.style.setProperty('--brand-color', e.target.value);
                                            }}
                                            className="w-16 h-16 rounded-2xl cursor-pointer border-4 border-white shadow-lg"
                                        />
                                    </div>
                                <div className="flex-grow space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Logo URL</label>
                                            <input 
                                                type="text" 
                                                value={logoUrl} 
                                                onChange={(e) => setLogoUrl(e.target.value)}
                                                placeholder="https://logo.com/img.png"
                                                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Banner URL</label>
                                            <input 
                                                type="text" 
                                                value={bannerUrl} 
                                                onChange={(e) => setBannerUrl(e.target.value)}
                                                placeholder="https://banner.com/img.jpg"
                                                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Descripción del Negocio</label>
                                        <textarea 
                                            value={description} 
                                            onChange={(e) => setDescription(e.target.value)}
                                            placeholder="Breve descripción..."
                                            className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm min-h-[80px]"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Instagram (User)</label>
                                            <input type="text" value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="@usuario" className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Facebook (URL)</label>
                                            <input type="text" value={facebook} onChange={e => setFacebook(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Sitio Web</label>
                                            <input type="text" value={sitioWeb} onChange={e => setSitioWeb(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Dirección Física</label>
                                        <input type="text" value={direccion} onChange={e => setDireccion(e.target.value)} placeholder="Calle y número, Ciudad" className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                                    </div>

                                    <div className="flex items-center gap-6 p-4 bg-slate-900 rounded-2xl">
                                        <div className="flex items-center gap-2">
                                            <input 
                                                type="checkbox" 
                                                id="darkModeToggle"
                                                checked={darkMode}
                                                onChange={e => setDarkMode(e.target.checked)}
                                                className="w-5 h-5 accent-teal-400"
                                            />
                                            <label htmlFor="darkModeToggle" className="text-white font-bold text-xs uppercase cursor-pointer">Activar Modo Oscuro para Clientes</label>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100">
                                        <span className="font-mono text-sm bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">{brandColor}</span>
                                        <button 
                                            onClick={async () => {
                                                const token = localStorage.getItem('token');
                                                setSaving(true);
                                                await fetch(`${API_URL}/admin/branding`, {
                                                    method: 'PUT',
                                                    headers: {
                                                        'Authorization': `Bearer ${token}`,
                                                        'Content-Type': 'application/json',
                                                        'X-Comercio-Id': tenant?.id.toString() || '0'
                                                    },
                                                    body: JSON.stringify({ 
                                                        color: brandColor,
                                                        logo: logoUrl,
                                                        banner: bannerUrl,
                                                        descripcion: description,
                                                        instagram: instagram,
                                                        facebook: facebook,
                                                        sitioWeb: sitioWeb,
                                                        direccion: direccion,
                                                        darkMode: darkMode
                                                    })
                                                });
                                                setSaving(false);
                                                alert('Identidad visual avanzada actualizada.');
                                            }}
                                            disabled={saving}
                                            className="w-full md:w-auto px-8 py-3 bg-teal-600 text-white font-black rounded-xl text-sm hover:bg-teal-700 transition disabled:opacity-50 shadow-xl shadow-teal-600/20 uppercase tracking-widest"
                                        >
                                            {saving ? 'Guardando...' : 'Guardar Identidad Global'}
                                        </button>
                                    </div>
                                        <p className="text-xs text-slate-400 italic">Vista previa en tiempo real. Click en "Aplicar" para guardar permanentemente.</p>
                                        {/* Preview */}
                                        <div className="flex items-center gap-3 mt-3">
                                            <div className="h-8 w-24 rounded-lg" style={{ backgroundColor: brandColor }}></div>
                                            <span className="text-xs font-bold text-slate-500">Así se verá tu botón principal</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>


                    </section>
                )}
            </main>

            {/* Modal Staff */}
            {isStaffModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
                        <h3 className="text-xl font-bold mb-4">{editingProf ? 'Editar Profesional' : 'Nuevo Profesional'}</h3>
                        <div className="space-y-4">
                            <input placeholder="Nombre" value={newProfName} onChange={e => setNewProfName(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border rounded-lg outline-none" />
                            <input placeholder="Especialidad" value={newProfEsp} onChange={e => setNewProfEsp(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border rounded-lg outline-none" />
                            <div className="flex gap-4 mt-6">
                                <button onClick={() => { setIsStaffModalOpen(false); setEditingProf(null); }} className="flex-grow py-2 bg-slate-100 text-slate-600 font-bold rounded-lg uppercase text-xs">Cancelar</button>
                                <button onClick={handleSaveProf} className="flex-grow py-2 bg-teal-600 text-white font-bold rounded-lg uppercase text-xs">Guardar</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Servicios */}
            {isServiceModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
                        <h3 className="text-xl font-bold mb-2">Servicios de {editingProf?.nombre}</h3>
                        <p className="text-slate-500 text-sm mb-4">Seleccioná qué servicios realiza este profesional.</p>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                            {servicios.map(s => (
                                <label key={s.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl cursor-pointer hover:bg-teal-50 transition border border-transparent hover:border-teal-200">
                                    <input 
                                        type="checkbox" 
                                        checked={selectedServices.includes(s.id)}
                                        onChange={e => e.target.checked ? setSelectedServices([...selectedServices, s.id]) : setSelectedServices(selectedServices.filter(id => id !== s.id))}
                                        className="w-5 h-5 text-teal-600 rounded"
                                    />
                                    <span className="font-medium text-slate-700">{s.nombre}</span>
                                </label>
                            ))}
                        </div>
                        <div className="flex gap-4 mt-6">
                            <button onClick={() => setIsServiceModalOpen(false)} className="flex-grow py-2 bg-slate-100 text-slate-600 font-bold rounded-lg uppercase text-xs">Cerrar</button>
                            <button onClick={handleAssignServices} className="flex-grow py-2 bg-teal-600 text-white font-bold rounded-lg uppercase text-xs">Vincular</button>
                        </div>
                    </div>
                </div>
            )}


            {/* Modal Servicios ABM */}
            {isServiceABMModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
                        <h3 className="text-xl font-bold mb-4">{editingService ? 'Editar Servicio' : 'Cargar Nuevo Servicio'}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nombre del Servicio</label>
                                <input placeholder="Ej: Corte de Pelo" value={newServiceName} onChange={e => setNewServiceName(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border rounded-lg outline-none" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Duración (min)</label>
                                    <input type="number" value={newServiceDur} onChange={e => setNewServiceDur(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border rounded-lg outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Precio ($)</label>
                                    <input type="number" value={newServicePrice} onChange={e => setNewServicePrice(e.target.value)} className="w-full px-4 py-2 bg-slate-50 border rounded-lg outline-none" />
                                </div>
                            </div>
                            <div className="flex gap-4 mt-6">
                                <button onClick={() => { setIsServiceABMModalOpen(false); setEditingService(null); }} className="flex-grow py-2 bg-slate-100 text-slate-600 font-bold rounded-lg uppercase text-xs">Cancelar</button>
                                <button onClick={handleSaveService} className="flex-grow py-2 bg-blue-600 text-white font-bold rounded-lg uppercase text-xs">Guardar Servicio</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>


    );
};

export default AdminDashboard;
