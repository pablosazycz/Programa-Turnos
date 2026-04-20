import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Rocket, Store, Mail, Lock, User, Globe } from 'lucide-react';

const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

const Register = () => {
    const [form, setForm] = useState({
        nombreDueno: '',
        email: '',
        password: '',
        comercioNombre: '',
        slug: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        if (name === 'slug') {
            setForm({ ...form, slug: value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') });
        } else {
            setForm({ ...form, [name]: value });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const resp = await fetch(`${API_URL}/comercios/registro`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });

            if (resp.ok) {
                alert("¡Comercio creado con éxito! Ahora podés iniciar sesión.");
                navigate('/login');
            } else {
                const data = await resp.json();
                setError(data.message || 'Error al registrar');
            }
        } catch (err) {
            setError('Error de conexión');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-indigo-100 via-slate-50 to-teal-50">
            <div className="w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl shadow-indigo-100/50 border border-slate-100 p-12 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Rocket className="w-48 h-48 text-indigo-600" />
                </div>

                <div className="relative">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-200">
                            <Rocket className="w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Empezá con TurnosPro</h1>
                    </div>

                    {error && <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-bold border border-red-100 mb-8">{error}</div>}

                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                            <h3 className="text-sm font-black uppercase tracking-widest text-indigo-600/50 mb-4">Datos Personales</h3>
                            <div className="relative">
                                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input required name="nombreDueno" placeholder="Tu Nombre Completo" className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-indigo-600 outline-none transition-all font-medium" value={form.nombreDueno} onChange={handleChange} />
                            </div>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input required type="email" name="email" placeholder="Email de Acceso" className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-indigo-600 outline-none transition-all font-medium" value={form.email} onChange={handleChange} />
                            </div>
                            <div className="relative">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input required type="password" name="password" placeholder="Crear Contraseña" className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-indigo-600 outline-none transition-all font-medium" value={form.password} onChange={handleChange} />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h3 className="text-sm font-black uppercase tracking-widest text-teal-600/50 mb-4">Tu Negocio</h3>
                            <div className="relative">
                                <Store className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input required name="comercioNombre" placeholder="Nombre de tu Comercio" className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-teal-500 outline-none transition-all font-medium" value={form.comercioNombre} onChange={handleChange} />
                            </div>
                            <div className="relative">
                                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input required name="slug" placeholder="URL deseada (ej: mi-pelu)" className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-teal-500 outline-none transition-all font-mono text-sm" value={form.slug} onChange={handleChange} />
                                <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">turnos.pro/{form.slug || '...'}</div>
                            </div>
                        </div>

                        <div className="md:col-span-2 pt-4">
                            <button disabled={loading} className="w-full py-5 bg-slate-900 text-white font-black rounded-[1.5rem] hover:bg-indigo-600 transition-all active:scale-95 shadow-xl shadow-indigo-100 text-lg uppercase tracking-widest">
                                {loading ? 'Creando tu espacio...' : 'Crear mi Plataforma ahora'}
                            </button>
                            <p className="text-center mt-6 text-slate-400 text-sm font-medium">¿Ya tenés cuenta? <button type="button" onClick={() => navigate('/login')} className="text-indigo-600 font-bold hover:underline">Iniciá sesión</button></p>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Register;
