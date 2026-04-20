import React, { useState, useEffect } from 'react';
import {
    Plus, Building2, ShieldCheck, LogOut, Edit2, Trash2, Power, PowerOff,
    KeyRound, X, TrendingUp, Users, Calendar, CheckCircle, Search,
    ChevronRight, ExternalLink, RefreshCcw, BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

interface Comercio {
    id: number;
    nombre: string;
    slug: string;
    activo: boolean;
    plan: string;
    branding_color: string;
    total_turnos: number;
    total_usuarios: number;
    total_profesionales: number;
    total_servicios: number;
}

interface Stats {
    totalComercios: number;
    activos: number;
    totalTurnos: number;
    totalClientes: number;
    turnosHoy: number;
    topComercios: { nombre: string; total_turnos: number }[];
}

type ModalType = 'create' | 'edit' | 'reset' | 'delete' | null;

const MasterControl = () => {
    const [comercios, setComercios] = useState<Comercio[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [activeTab, setActiveTab] = useState<'comercios' | 'stats'>('comercios');

    // Modal state
    const [modal, setModal] = useState<ModalType>(null);
    const [selectedComercio, setSelectedComercio] = useState<Comercio | null>(null);

    // Form state
    const [fNombre, setFNombre] = useState('');
    const [fSlug, setFSlug] = useState('');
    const [fAdminUser, setFAdminUser] = useState('');
    const [fAdminPass, setFAdminPass] = useState('');
    const [fNewPass, setFNewPass] = useState('');
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const navigate = useNavigate();
    const token = localStorage.getItem('token');
    const auth = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    const fetchAll = async () => {
        setLoading(true);
        try {
            const [cData, sData] = await Promise.all([
                fetch(`${API_URL}/master/comercios`, { headers: auth }).then(r => r.json()),
                fetch(`${API_URL}/master/stats`, { headers: auth }).then(r => r.json())
            ]);
            setComercios(Array.isArray(cData) ? cData : []);
            setStats(sData);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchAll(); }, []);

    const showMsg = (type: 'ok' | 'err', text: string) => {
        setMsg({ type, text });
        setTimeout(() => setMsg(null), 3500);
    };

    const openModal = (type: ModalType, comercio?: Comercio) => {
        setSelectedComercio(comercio || null);
        if (type === 'edit' && comercio) {
            setFNombre(comercio.nombre);
            setFSlug(comercio.slug);
        } else {
            setFNombre(''); setFSlug(''); setFAdminUser(''); setFAdminPass(''); setFNewPass('');
        }
        setModal(type);
    };

    const closeModal = () => { setModal(null); setSelectedComercio(null); };

    // ── ACCIONES ────────────────────────────────────────────────────────────

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const resp = await fetch(`${API_URL}/master/comercios`, {
                method: 'POST',
                headers: auth,
                body: JSON.stringify({ nombre: fNombre, slug: fSlug, adminUser: fAdminUser, adminPass: fAdminPass })
            });
            if (resp.ok) { showMsg('ok', 'Comercio creado con éxito'); closeModal(); fetchAll(); }
            else { const d = await resp.json(); showMsg('err', d.message || 'Error al crear'); }
        } catch { showMsg('err', 'Error de conexión'); }
        finally { setSaving(false); }
    };

    const handleEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedComercio) return;
        setSaving(true);
        try {
            const resp = await fetch(`${API_URL}/master/comercios/${selectedComercio.id}`, {
                method: 'PUT',
                headers: auth,
                body: JSON.stringify({ nombre: fNombre, slug: fSlug })
            });
            if (resp.ok) { showMsg('ok', 'Comercio actualizado'); closeModal(); fetchAll(); }
            else showMsg('err', 'Error al actualizar');
        } catch { showMsg('err', 'Error de conexión'); }
        finally { setSaving(false); }
    };

    const handleToggleStatus = async (comercio: Comercio) => {
        try {
            await fetch(`${API_URL}/master/comercios/${comercio.id}/status`, {
                method: 'PATCH',
                headers: auth,
                body: JSON.stringify({ activo: !comercio.activo })
            });
            fetchAll();
        } catch { showMsg('err', 'Error al cambiar estado'); }
    };

    const handleDelete = async () => {
        if (!selectedComercio) return;
        setSaving(true);
        try {
            const resp = await fetch(`${API_URL}/master/comercios/${selectedComercio.id}`, {
                method: 'DELETE', headers: auth
            });
            if (resp.ok) { showMsg('ok', 'Comercio eliminado'); closeModal(); fetchAll(); }
            else showMsg('err', 'Error al eliminar');
        } catch { showMsg('err', 'Error de conexión'); }
        finally { setSaving(false); }
    };

    const handleChangePlan = async (comercioId: number, newPlan: string) => {
        try {
            await fetch(`${API_URL}/master/comercios/${comercioId}/plan`, {
                method: 'PATCH',
                headers: auth,
                body: JSON.stringify({ plan: newPlan })
            });
            setComercios(prev => prev.map(c => c.id === comercioId ? { ...c, plan: newPlan } : c));
            showMsg('ok', 'Plan actualizado');
        } catch { showMsg('err', 'Error al actualizar plan'); }
    };

    const handleResetPass = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedComercio) return;
        setSaving(true);
        try {
            const resp = await fetch(`${API_URL}/master/comercios/${selectedComercio.id}/reset-password`, {
                method: 'POST',
                headers: auth,
                body: JSON.stringify({ newPassword: fNewPass })
            });
            if (resp.ok) { showMsg('ok', 'Contraseña restablecida'); closeModal(); }
            else showMsg('err', 'Error al restablecer');
        } catch { showMsg('err', 'Error de conexión'); }
        finally { setSaving(false); }
    };

    const filtered = comercios.filter(c =>
        c.nombre.toLowerCase().includes(search.toLowerCase()) ||
        c.slug.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-slate-950 text-white">
            {/* Toast */}
            {msg && (
                <div className={`fixed top-6 right-6 z-[100] px-6 py-4 rounded-2xl font-bold shadow-2xl flex items-center gap-3 transition-all ${msg.type === 'ok' ? 'bg-teal-500 text-white' : 'bg-red-500 text-white'}`}>
                    {msg.type === 'ok' ? <CheckCircle className="w-5 h-5" /> : <X className="w-5 h-5" />}
                    {msg.text}
                </div>
            )}

            {/* Header */}
            <header className="border-b border-slate-800 px-8 py-5 flex items-center justify-between sticky top-0 bg-slate-950/95 backdrop-blur-sm z-40">
                <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-indigo-600 rounded-xl">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black tracking-tight uppercase">Master Control</h1>
                        <p className="text-slate-500 text-xs font-medium">Panel SaaS Multi-Tenant</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={fetchAll} className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition">
                        <RefreshCcw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={() => openModal('create')}
                        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition text-sm"
                    >
                        <Plus className="w-4 h-4" /> Nuevo Comercio
                    </button>
                    <button
                        onClick={() => { localStorage.clear(); navigate('/login'); }}
                        className="flex items-center gap-2 px-4 py-2.5 text-red-400 hover:bg-red-500/10 font-bold rounded-xl transition text-sm"
                    >
                        <LogOut className="w-4 h-4" /> Salir
                    </button>
                </div>
            </header>

            {/* Stats Cards */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-8 pt-8">
                    {[
                        { label: 'Comercios', value: stats.totalComercios, icon: Building2, color: 'text-indigo-400' },
                        { label: 'Activos', value: stats.activos, icon: CheckCircle, color: 'text-teal-400' },
                        { label: 'Turnos Totales', value: stats.totalTurnos, icon: Calendar, color: 'text-blue-400' },
                        { label: 'Turnos Hoy', value: stats.turnosHoy, icon: TrendingUp, color: 'text-yellow-400' },
                        { label: 'Clientes', value: stats.totalClientes, icon: Users, color: 'text-pink-400' },
                    ].map(({ label, value, icon: Icon, color }) => (
                        <div key={label} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-2">{label}</p>
                            <div className="flex items-end justify-between">
                                <span className="text-3xl font-black">{value}</span>
                                <Icon className={`w-6 h-6 ${color}`} />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2 px-8 pt-8 pb-4">
                <button
                    onClick={() => setActiveTab('comercios')}
                    className={`px-5 py-2.5 rounded-xl font-bold text-sm transition ${activeTab === 'comercios' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                >
                    <Building2 className="w-4 h-4 inline mr-2" />Comercios ({comercios.length})
                </button>
                <button
                    onClick={() => setActiveTab('stats')}
                    className={`px-5 py-2.5 rounded-xl font-bold text-sm transition ${activeTab === 'stats' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                >
                    <BarChart3 className="w-4 h-4 inline mr-2" />Rankings
                </button>
            </div>

            <main className="px-8 pb-12">
                {activeTab === 'comercios' ? (
                    <>
                        {/* Search */}
                        <div className="relative mb-6 max-w-sm">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Buscar comercio..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-sm font-medium outline-none focus:border-indigo-500 transition"
                            />
                        </div>

                        {/* Tabla de comercios */}
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="border-b border-slate-800">
                                    <tr className="text-slate-500 text-xs uppercase tracking-widest font-bold">
                                        <th className="px-6 py-4">Comercio</th>
                                        <th className="px-6 py-4">Slug / URL</th>
                                        <th className="px-6 py-4 text-center">Plan</th>
                                        <th className="px-6 py-4 text-center">Estado</th>
                                        <th className="px-6 py-4 text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {loading ? (
                                        Array.from({ length: 4 }).map((_, i) => (
                                            <tr key={i} className="animate-pulse">
                                                <td colSpan={6} className="px-6 py-5">
                                                    <div className="h-4 bg-slate-800 rounded w-full" />
                                                </td>
                                            </tr>
                                        ))
                                    ) : filtered.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-16 text-center text-slate-600 italic font-medium">
                                                No hay comercios registrados.
                                            </td>
                                        </tr>
                                    ) : (
                                        filtered.map(c => (
                                            <tr key={c.id} className="hover:bg-slate-800/40 transition group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-sm flex-shrink-0"
                                                            style={{ backgroundColor: c.branding_color || '#6366f1' }}
                                                        >
                                                            {c.nombre[0].toUpperCase()}
                                                        </div>
                                                        <span className="font-bold text-white">{c.nombre}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono text-slate-400 text-sm">/{c.slug}</span>
                                                        <a href={`/${c.slug}`} target="_blank" rel="noreferrer"
                                                            className="text-slate-600 hover:text-indigo-400 transition opacity-0 group-hover:opacity-100">
                                                            <ExternalLink className="w-3.5 h-3.5" />
                                                        </a>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <select 
                                                        value={c.plan || 'Free'}
                                                        onChange={(e) => handleChangePlan(c.id, e.target.value)}
                                                        className="px-2 py-1 bg-slate-800 text-xs font-bold rounded outline-none cursor-pointer border border-slate-700 hover:border-indigo-500 transition"
                                                    >
                                                        <option value="Free">Free</option>
                                                        <option value="Pro">Pro</option>
                                                        <option value="Enterprise">Enterprise</option>
                                                    </select>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <button
                                                        onClick={() => handleToggleStatus(c)}
                                                        className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition ${
                                                            c.activo
                                                                ? 'bg-teal-500/20 text-teal-400 hover:bg-red-500/20 hover:text-red-400'
                                                                : 'bg-red-500/20 text-red-400 hover:bg-teal-500/20 hover:text-teal-400'
                                                        }`}
                                                        title={c.activo ? 'Click para desactivar' : 'Click para activar'}
                                                    >
                                                        {c.activo ? 'Activo' : 'Inactivo'}
                                                    </button>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <button
                                                            onClick={() => openModal('edit', c)}
                                                            className="p-2 text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition"
                                                            title="Editar"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleToggleStatus(c)}
                                                            className="p-2 text-slate-500 hover:text-yellow-400 hover:bg-yellow-500/10 rounded-lg transition"
                                                            title={c.activo ? 'Desactivar' : 'Activar'}
                                                        >
                                                            {c.activo ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                                                        </button>
                                                        <button
                                                            onClick={() => openModal('reset', c)}
                                                            className="p-2 text-slate-500 hover:text-teal-400 hover:bg-teal-500/10 rounded-lg transition"
                                                            title="Reset contraseña"
                                                        >
                                                            <KeyRound className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => openModal('delete', c)}
                                                            className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                        <a
                                                            href={`/${c.slug}/admin`}
                                                            className="p-2 text-slate-500 hover:text-white hover:bg-slate-700 rounded-lg transition"
                                                            title="Ir al panel"
                                                        >
                                                            <ChevronRight className="w-4 h-4" />
                                                        </a>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    /* Rankings Tab */
                    stats && (
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                            <div className="p-6 border-b border-slate-800">
                                <h2 className="font-bold text-lg">Top Comercios por Turnos</h2>
                                <p className="text-slate-500 text-sm">Ranking de actividad en la plataforma</p>
                            </div>
                            <div className="divide-y divide-slate-800">
                                {stats.topComercios.map((c, i) => (
                                    <div key={c.nombre} className="flex items-center justify-between px-6 py-5 hover:bg-slate-800/40 transition">
                                        <div className="flex items-center gap-4">
                                            <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-black ${
                                                i === 0 ? 'bg-yellow-500 text-yellow-900' :
                                                i === 1 ? 'bg-slate-400 text-slate-900' :
                                                i === 2 ? 'bg-amber-600 text-amber-900' :
                                                'bg-slate-800 text-slate-400'
                                            }`}>{i + 1}</span>
                                            <span className="font-bold">{c.nombre}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-2 bg-indigo-600 rounded-full" style={{ width: `${Math.round((c.total_turnos / (stats.topComercios[0]?.total_turnos || 1)) * 120)}px` }} />
                                            <span className="font-black text-indigo-400 w-12 text-right">{c.total_turnos}</span>
                                        </div>
                                    </div>
                                ))}
                                {stats.topComercios.length === 0 && (
                                    <div className="px-6 py-12 text-center text-slate-600 italic">Sin datos aún.</div>
                                )}
                            </div>
                        </div>
                    )
                )}
            </main>

            {/* ── MODALES ──────────────────────────────────────────────────────── */}

            {/* Modal Crear */}
            {modal === 'create' && (
                <Modal title="Nuevo Comercio" onClose={closeModal}>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <Field label="Nombre Fantasía">
                            <input required className={inputCls} value={fNombre} onChange={e => setFNombre(e.target.value)} placeholder="Ej: Barbería Don Juan" />
                        </Field>
                        <Field label="Slug (URL)">
                            <input required className={`${inputCls} font-mono`} value={fSlug}
                                onChange={e => setFSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))}
                                placeholder="barberia-don-juan" />
                        </Field>
                        <hr className="border-slate-700 my-2" />
                        <Field label="Usuario Admin">
                            <input required className={inputCls} value={fAdminUser} onChange={e => setFAdminUser(e.target.value)} placeholder="admin_juan" />
                        </Field>
                        <Field label="Contraseña Inicial">
                            <input required type="password" className={inputCls} value={fAdminPass} onChange={e => setFAdminPass(e.target.value)} />
                        </Field>
                        <div className="flex gap-3 pt-2">
                            <button type="button" onClick={closeModal} className={btnSecondary}>Cancelar</button>
                            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Creando...' : 'Crear Comercio'}</button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal Editar */}
            {modal === 'edit' && selectedComercio && (
                <Modal title={`Editar: ${selectedComercio.nombre}`} onClose={closeModal}>
                    <form onSubmit={handleEdit} className="space-y-4">
                        <Field label="Nombre">
                            <input required className={inputCls} value={fNombre} onChange={e => setFNombre(e.target.value)} />
                        </Field>
                        <Field label="Slug">
                            <input required className={`${inputCls} font-mono`} value={fSlug}
                                onChange={e => setFSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))} />
                        </Field>
                        <div className="flex gap-3 pt-2">
                            <button type="button" onClick={closeModal} className={btnSecondary}>Cancelar</button>
                            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Guardando...' : 'Guardar Cambios'}</button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal Reset Password */}
            {modal === 'reset' && selectedComercio && (
                <Modal title={`Restablecer contraseña de ${selectedComercio.nombre}`} onClose={closeModal}>
                    <p className="text-slate-400 text-sm mb-4">Esta acción cambiará la contraseña del administrador de este comercio.</p>
                    <form onSubmit={handleResetPass} className="space-y-4">
                        <Field label="Nueva Contraseña">
                            <input required type="password" className={inputCls} value={fNewPass} onChange={e => setFNewPass(e.target.value)} />
                        </Field>
                        <div className="flex gap-3 pt-2">
                            <button type="button" onClick={closeModal} className={btnSecondary}>Cancelar</button>
                            <button type="submit" disabled={saving} className="flex-grow py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition text-sm">
                                {saving ? 'Restableciendo...' : 'Restablecer Contraseña'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Modal Delete */}
            {modal === 'delete' && selectedComercio && (
                <Modal title="¿Eliminar este comercio?" onClose={closeModal}>
                    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl mb-6">
                        <p className="text-red-400 font-bold text-sm">⚠️ Esta acción es irreversible.</p>
                        <p className="text-slate-400 text-sm mt-1">Se eliminarán todos los turnos, clientes y datos de <strong className="text-white">{selectedComercio.nombre}</strong>.</p>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={closeModal} className={btnSecondary}>Cancelar</button>
                        <button onClick={handleDelete} disabled={saving}
                            className="flex-grow py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition text-sm">
                            {saving ? 'Eliminando...' : 'Sí, eliminar definitivamente'}
                        </button>
                    </div>
                </Modal>
            )}
        </div>
    );
};

// ── HELPERS ─────────────────────────────────────────────────────────────────

const inputCls = "w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white outline-none focus:border-indigo-500 transition text-sm font-medium placeholder:text-slate-600";
const btnPrimary = "flex-grow py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition text-sm disabled:opacity-50";
const btnSecondary = "flex-grow py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition text-sm";

const Modal = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) => (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-slate-800">
                <h3 className="font-bold text-lg">{title}</h3>
                <button onClick={onClose} className="p-2 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition">
                    <X className="w-5 h-5" />
                </button>
            </div>
            <div className="p-6">{children}</div>
        </div>
    </div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">{label}</label>
        {children}
    </div>
);

export default MasterControl;
