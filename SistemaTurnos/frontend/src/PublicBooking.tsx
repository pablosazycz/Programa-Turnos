import { useState, useEffect } from 'react';
import { format, addDays, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { Calendar, Clock, ChevronRight, User, Phone, CheckCircle, X, MessageCircle, ArrowRight, Scissors, CreditCard, Trash2, Search, Globe, MapPin } from 'lucide-react';

// Custom Brand Icons (removed in Lucide v1)
const Instagram = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
);

const Facebook = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
);




import { crearTurno } from './api';
import { useTenant } from './TenantContext';


const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

interface Servicio {
  id: number;
  nombre: string;
  duracionMinutos: number;
  precio: number;
}

function PublicBooking() {
  const { tenant } = useTenant();
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [profesionales, setProfesionales] = useState<any[]>([]);
  const [selectedServicios, setSelectedServicios] = useState<Servicio[]>([]);
  
  const [selectedProf, setSelectedProf] = useState<any>(null);
  
  const [loading, setLoading] = useState(false);
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  const [whatsapp, setWhatsapp] = useState('5491100000000');
  const [config, setConfig] = useState({ apertura: 9, cierre: 18, intervalo: 30 });
  
  // Formulario
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [dni, setDni] = useState('');

  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Guardado local de datos del cliente
  useEffect(() => {
    const savedNombre = localStorage.getItem('clienteNombre');
    const savedTel = localStorage.getItem('clienteTelefono');
    const savedDni = localStorage.getItem('clienteDni');
    if (savedNombre) setNombre(savedNombre);
    if (savedTel) setTelefono(savedTel);
    if (savedDni) setDni(savedDni);
  }, []);

  // Mis Turnos
  const [misTurnosOpen, setMisTurnosOpen] = useState(false);
  const [misTurnosDni, setMisTurnosDni] = useState('');
  const [misTurnosList, setMisTurnosList] = useState<any[]>([]);
  const [misTurnosLoading, setMisTurnosLoading] = useState(false);
  const [misTurnosError, setMisTurnosError] = useState('');

  const fetchMisTurnos = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!misTurnosDni) return;
    setMisTurnosLoading(true);
    setMisTurnosError('');
    try {
      const resp = await fetch(`${API_URL}/mis-turnos/${misTurnosDni}`, {
        headers: { 'X-Comercio-Id': tenant?.id.toString() || '0' }
      });
      if (resp.ok) {
        setMisTurnosList(await resp.json());
      } else {
        setMisTurnosError('Error al cargar turnos.');
      }
    } catch (error) {
      setMisTurnosError('Error de conexión.');
    } finally {
      setMisTurnosLoading(false);
    }
  };

  const handleCancelMisTurno = async (id: number) => {
    if (!confirm('¿Seguro querés cancelar este turno?')) return;
    try {
      const resp = await fetch(`${API_URL}/mis-turnos/${id}?dni=${misTurnosDni}`, {
        method: 'DELETE',
        headers: { 'X-Comercio-Id': tenant?.id.toString() || '0' }
      });
      if (resp.ok) {
        setMisTurnosList(prev => prev.filter(t => t.id !== id));
      } else {
        alert('Error al cancelar.');
      }
    } catch (error) {
      alert('Error de conexión.');
    }
  };

  // Generar 14 días a partir de hoy para el selector
  const days = Array.from({ length: 14 }).map((_, i) => addDays(new Date(), i));

  // El intervalo dinámico asegura que se dibuje la grilla correcta si el servicio dura 15 o 45 mins.
  const dynamicInterval = selectedServicios.length > 0 
      ? Math.max(15, selectedServicios.reduce((sum, s) => sum + s.duracionMinutos, 0)) 
      : (config.intervalo || 30);

  // Generar todos los slots posibles basados en config y duración
  const allDaySlots = Array.from({ length: Math.floor(((config.cierre - config.apertura) * 60) / dynamicInterval) }).map((_, i) => {
    const totalMinutes = i * dynamicInterval;
    const h = Math.floor(totalMinutes / 60) + config.apertura;
    const m = totalMinutes % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  });

  const fetchDisponibilidad = async (date: Date) => {
    if (selectedServicios.length === 0) {
      setSlots([]);
      return;
    }
    setLoading(true);
    try {
      const isoDate = date.toISOString();
      const pId = selectedProf?.id || 0;
      // Construir la querystring para múltiples servicios
      const sq = selectedServicios.map(s => `servicios=${s.id}`).join('&');
      
      const resp = await fetch(`${API_URL}/disponibilidad?fecha=${isoDate}&${sq}&profesionalId=${pId}`, {
        headers: { 'X-Comercio-Id': tenant?.id.toString() || '0' }
      });
      const data = await resp.json();
      if (Array.isArray(data)) {
        setSlots(data.map((s: string) => format(parseISO(s), 'HH:mm')));
      } else {
        setSlots([]);
      }

    } catch (error) {
      console.error('Error fetching disponibilidad:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConfig = async () => {
    const tenantHeader: Record<string, string> = { 'X-Comercio-Id': (tenant?.id ?? 0).toString() };
    try {
      // Intentar obtener whatsapp primero, si falla no bloquea el resto
      try {
        const respWA = await fetch(`${API_URL}/config/whatsapp_contacto`, { headers: tenantHeader });
        if (respWA.ok) {
           const dataWA = await respWA.json();
           if (dataWA.valor) setWhatsapp(dataWA.valor);
        }
      } catch (e) { console.log('Sin whatsapp custom') }

      const apResp = await fetch(`${API_URL}/config/horario_apertura`, { headers: tenantHeader });
      const ciResp = await fetch(`${API_URL}/config/horario_cierre`, { headers: tenantHeader });
      const intResp = await fetch(`${API_URL}/config/intervalo_slots`, { headers: tenantHeader });
      const servResp = await fetch(`${API_URL}/servicios`, { headers: tenantHeader });
      
      const apData = apResp.ok ? await apResp.json() : { valor: '9' };
      const ciData = ciResp.ok ? await ciResp.json() : { valor: '18' };
      const intData = intResp.ok ? await intResp.json() : { valor: '30' };
      const sData = servResp.ok ? await servResp.json() : [];
      
      setServicios(Array.isArray(sData) ? sData : []);

      setConfig({
        apertura: parseInt(apData.valor || '9'),
        cierre: parseInt(ciData.valor || '18'),
        intervalo: parseInt(intData.valor || '30')
      });
    } catch (e) { console.error('Error cargando config inicial:', e); }
  };

  const fetchProfesionales = async (servicioId: number) => {
    try {
      const resp = await fetch(`${API_URL}/profesionales/servicio/${servicioId}`, {
        headers: { 'X-Comercio-Id': (tenant?.id ?? 0).toString() }
      });
      const data = await resp.json();
      setProfesionales(Array.isArray(data) ? data : []);
    } catch {
      setProfesionales([]);
    }
  };


  useEffect(() => {
    fetchConfig();
  }, []);

  useEffect(() => {
    if (selectedServicios.length > 0) {
      fetchDisponibilidad(selectedDate);
    } else {
      setSlots([]);
    }
  }, [selectedDate, selectedServicios, selectedProf]);

  useEffect(() => {
    if (selectedServicios.length > 0) {
      // When multiple services are selected, the professional selection might need to be more complex.
      // For simplicity, we'll fetch professionals for the first selected service.
      fetchProfesionales(selectedServicios[0].id);
    } else {
      setProfesionales([]);
      setSelectedProf(null);
    }
  }, [selectedServicios]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || selectedServicios.length === 0) return;
    setLoading(true);
    try {
      const turnoDate = new Date(selectedDate);
      const [hours, minutes] = selectedSlot.split(':');
      turnoDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      // Para el MVP Multi-Reserva, creamos turnos consecutivos
      let currentStartTime = turnoDate;
      for (const svc of selectedServicios) {
        await crearTurno({
          clienteDni: dni,
          clienteNombre: nombre,
          clienteTelefono: telefono,
          servicioId: svc.id,
          profesionalId: selectedProf?.id || undefined,
          fechaHora: currentStartTime.toISOString(),
          estado: 'Agendado'
        });
        currentStartTime = new Date(currentStartTime.getTime() + svc.duracionMinutos * 60000);
      }



      // Guardar en localStorage
      localStorage.setItem('clienteNombre', nombre);
      localStorage.setItem('clienteTelefono', telefono);
      localStorage.setItem('clienteDni', dni);

      setSuccess(true);
      setTimeout(() => {
        setModalOpen(false);
        setSuccess(false);
        setSelectedSlot(null);
        fetchDisponibilidad(selectedDate);
      }, 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al agendar.');
    } finally {
      setLoading(false);
    }
  };

  // Helper: Reemplaza variables {{Var}} con datos reales del turno
  const buildWhatsAppMessage = (template?: string) => {
    const comercioNombre = tenant?.nombre || 'Nuestro Comercio';
    const fecha = selectedSlot 
      ? `${format(selectedDate, "EEEE d 'de' MMMM", { locale: es })} a las ${selectedSlot}` 
      : 'próximamente';
    const serviciosTexto = selectedServicios.map(s => s.nombre).join(', ') || 'Consulta general';

    const defaultMsg = `Hola, tengo un turno en ${comercioNombre} para el ${fecha}. Servicios: ${serviciosTexto}`;
    if (!template) return defaultMsg;
    return template
      .replace(/\{\{Comercio\}\}/g, comercioNombre)
      .replace(/\{\{Fecha\}\}/g, fecha)
      .replace(/\{\{Servicios\}\}/g, serviciosTexto);
  };

  const whatsappUrl = `https://wa.me/${whatsapp}?text=${encodeURIComponent(buildWhatsAppMessage())}`;


  return (
    <>
      <style>{`
        :root {
          --brand-color: ${tenant?.branding_color || '#6366f1'};
        }
        .bg-brand { background-color: var(--brand-color); }
        .text-brand { color: var(--brand-color); }
        .border-brand { border-color: var(--brand-color); }
        .ring-brand { --tw-ring-color: var(--brand-color); }
        
        /* Overrides para que Tailwind use el color dinámico */
        .btn-primary { 
           background-color: var(--brand-color);
           color: white;
           transition: all 0.2s;
        }
        .btn-primary:hover {
           filter: brightness(1.1);
           transform: translateY(-1px);
        }
      `}</style>
      
      <div className={`min-h-screen font-sans pb-32 transition-colors duration-500 ${tenant?.dark_mode ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'}`}>
      {/* Navbar simplificada */}
      <nav className={`border-b px-6 py-4 sticky top-0 z-40 transition-colors ${tenant?.dark_mode ? 'bg-slate-900/80 backdrop-blur-md border-slate-800' : 'bg-white/80 backdrop-blur-md border-slate-200'}`}>
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-lg bg-brand`}>
              <Calendar className={`w-5 h-5 ${tenant?.dark_mode ? 'text-slate-900' : 'text-white'}`} />
            </div>
            <span className="text-xl font-black tracking-tighter uppercase">Turnos Pro</span>
          </div>
          <button
            onClick={() => {
              setMisTurnosDni(dni);
              setMisTurnosOpen(true);
              if (dni) fetchMisTurnos();
            }}
            className="text-sm font-bold text-slate-600 hover:text-brand transition"
          >
            Mis Turnos
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-0 md:px-6 pt-0 md:pt-12">
        {/* Encabezado con Banner y Logo */}
        <header className="mb-10 text-center relative">
          {tenant?.banner_url && (
            <div className="w-full h-48 md:h-64 overflow-hidden md:rounded-3xl mb-8 relative">
              <img src={tenant.banner_url} alt="Banner" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end justify-center pb-6">
                 {tenant?.logo_url && (
                    <div className="w-24 h-24 bg-white rounded-2xl p-1 shadow-2xl animate-in zoom-in duration-700">
                      <img src={tenant.logo_url} alt="Logo" className="w-full h-full object-contain rounded-xl" />
                    </div>
                 )}
              </div>
            </div>
          )}
          
          {!tenant?.banner_url && tenant?.logo_url && (
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-white rounded-2xl p-4 shadow-xl border border-slate-100">
                <img src={tenant.logo_url} alt="Logo" className="w-full h-full object-contain" />
              </div>
            </div>
          )}

          <h1 className="text-4xl md:text-5xl font-black mb-4 tracking-tighter uppercase italic leading-none px-4">
            {tenant?.nombre || 'Sistema de Turnos'}
          </h1>
          <p className="text-lg md:text-xl text-slate-500 font-medium px-4 max-w-2xl mx-auto mb-6">
            {tenant?.descripcion || 'Sacá tu turno de forma rápida y sencilla.'}
          </p>

          {/* Redes Sociales y Dirección */}
          <div className="flex flex-wrap justify-center gap-4 px-4 pb-8">
            {tenant?.instagram && (
              <a href={`https://instagram.com/${tenant.instagram.replace('@','')}`} target="_blank" className="flex items-center gap-2 px-4 py-2 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600 text-white rounded-full text-xs font-bold hover:scale-105 transition shadow-lg shadow-purple-500/20">
                <Instagram className="w-4 h-4" /> Instagram
              </a>
            )}
            {tenant?.facebook && (
              <a href={tenant.facebook} target="_blank" className="flex items-center gap-2 px-4 py-2 bg-[#1877F2] text-white rounded-full text-xs font-bold hover:scale-105 transition shadow-lg shadow-blue-500/20">
                <Facebook className="w-4 h-4" /> Facebook
              </a>
            )}
            {tenant?.sitio_web && (
              <a href={tenant.sitio_web} target="_blank" className={`flex items-center gap-2 px-4 py-2 ${tenant?.dark_mode ? 'bg-slate-800' : 'bg-white'} border border-slate-200 rounded-full text-xs font-bold hover:scale-105 transition shadow-sm`}>
                <Globe className="w-4 h-4" /> Web
              </a>
            )}
            {tenant?.direccion && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tenant.direccion)}`} target="_blank" className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-full text-xs font-bold hover:scale-105 transition shadow-lg shadow-brand/20">
                <MapPin className="w-4 h-4" /> Cómo llegar
              </a>
            )}
          </div>
        </header>

        {/* PASO 1: Selección de Servicio */}
        <div className="mb-12">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-slate-200 pb-2">
            <span className="bg-slate-900 text-white w-6 h-6 rounded-full flex items-center justify-center text-[10px]">1</span> 
            Seleccioná un Servicio
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {servicios.map(svc => (
              <button 
                key={svc.id}
                onClick={() => {
                    const exists = selectedServicios.find(s => s.id === svc.id);
                    if (exists) {
                      setSelectedServicios(selectedServicios.filter(s => s.id !== svc.id));
                    } else {
                      setSelectedServicios([...selectedServicios, svc]);
                    }
                  }}
                  className={`w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group ${
                    selectedServicios.find(s => s.id === svc.id)
                      ? 'border-brand bg-brand/5 shadow-md' 
                      : 'border-slate-100 hover:border-brand/30 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${selectedServicios.find(s => s.id === svc.id) ? 'bg-brand text-white' : tenant?.dark_mode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500 group-hover:bg-brand/10 group-hover:text-brand'}`}>
                      <Scissors className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className={`font-bold transition-colors uppercase tracking-tight ${tenant?.dark_mode ? 'text-white' : 'text-slate-900'} group-hover:text-brand`}>{svc.nombre}</h3>
                      <div className="flex items-center gap-3 text-sm text-slate-500 mt-1">
                        <span className="flex items-center gap-1 font-medium"><Clock className="w-3.5 h-3.5 text-brand/60" /> {svc.duracionMinutos} min</span>
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        <span className={`font-bold ${tenant?.dark_mode ? 'text-brand' : 'text-slate-800'}`}>$ {svc.precio}</span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className={`w-5 h-5 transition-transform ${selectedServicios.find(s => s.id === svc.id) ? 'text-brand translate-x-1' : 'text-slate-300 group-hover:text-brand/40'}`} />
                </button>
            ))}
          </div>
        </div>

        {/* PASO 2: Selección de Profesional */}
        {selectedServicios.length > 0 && (
          <div className="mb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="bg-slate-900 text-white w-6 h-6 rounded-full flex items-center justify-center text-[10px]">2</span> 
              Elegí quién te atiende
            </h2>
            <div className="flex flex-wrap gap-4">
              <button 
                onClick={() => { setSelectedProf(null); setSelectedSlot(null); }}
                className={`px-6 py-4 rounded-2xl border-2 font-bold transition-all ${
                  !selectedProf ? 'border-brand bg-brand/5 text-brand' : 'border-slate-100 bg-white hover:border-slate-200 text-slate-600'
                }`}
              >
                Cualquiera disponible
              </button>
              {profesionales.map(p => (
                <button 
                  key={p.id}
                  onClick={() => { setSelectedProf(p); setSelectedSlot(null); }}
                  className={`px-6 py-4 rounded-2xl border-2 font-bold transition-all ${
                    selectedProf?.id === p.id ? 'border-brand bg-brand/5 text-brand' : 'border-slate-100 bg-white hover:border-slate-200 text-slate-600'
                  }`}
                >
                  {p.nombre}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PASO 3: Calendario */}
        {selectedServicios.length > 0 && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="bg-slate-900 text-white w-6 h-6 rounded-full flex items-center justify-center text-[10px]">3</span> 
              Fecha y Hora
            </h2>
            
            <div className="flex gap-4 overflow-x-auto pb-6 scrollbar-hide -mx-4 px-4 overflow-y-hidden">
              {days.map((day) => (
                <button
                  key={day.toISOString()}
                  onClick={() => { setSelectedDate(day); setSelectedSlot(null); }}
                  className={`flex-shrink-0 w-24 py-5 rounded-2xl flex flex-col items-center transition-all ${
                    day.toDateString() === selectedDate.toDateString()
                      ? 'bg-slate-900 text-white shadow-xl shadow-slate-900/20 scale-105'
                      : 'bg-white text-slate-500 hover:bg-slate-50 border border-slate-100'
                  }`}
                >
                  <span className="text-xs font-bold uppercase mb-1">{format(day, 'EEE', { locale: es })}</span>
                  <span className="text-2xl font-black">{format(day, 'd')}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-4">
              {allDaySlots.map(slot => {
                const isOccupied = !slots.includes(slot);
                return (
                  <button
                    key={slot}
                    disabled={isOccupied}
                    onClick={() => setSelectedSlot(slot)}
                    className={`py-4 rounded-xl font-bold text-sm transition-all ${
                      isOccupied 
                        ? 'bg-slate-100 text-slate-300 cursor-not-allowed border border-slate-50 opacity-50' 
                        : selectedSlot === slot
                          ? 'bg-brand text-white shadow-lg shadow-brand/30'
                          : 'bg-white text-slate-700 hover:bg-brand/5 hover:text-brand border border-slate-200'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Botón flotante de WhatsApp */}
      <a 
        href={whatsappUrl} 
        target="_blank" 
        rel="noopener noreferrer"
        className="fixed bottom-8 right-8 bg-green-500 text-white p-4 rounded-full shadow-2xl hover:bg-green-600 transition-all hover:scale-110 active:scale-95 group z-40"
      >
        <MessageCircle className="w-8 h-8" />
        <span className="absolute right-full mr-4 bg-slate-900 text-white px-3 py-1.5 rounded-lg text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          ¿Tenés dudas? ¡Escribinos!
        </span>
      </a>

      {/* Botón de Reserva (Sticky) */}
      {selectedSlot && (
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-white/80 backdrop-blur-md border-t border-slate-100 flex justify-center animate-in slide-in-from-bottom-full duration-500 z-30">
          <button 
            onClick={() => setModalOpen(true)}
            className="w-full max-w-md bg-slate-900 text-brand py-4 rounded-2xl font-black text-lg shadow-2xl shadow-slate-900/40 hover:bg-slate-800 transition-all active:scale-95 flex items-center justify-center gap-3"
          >
            Confirmar Turno <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* Modal de Datos del Cliente */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="p-8">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Tus Datos</h3>
                  <p className="text-slate-500 font-medium">Completá para finalizar la reserva.</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full transition">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {errorMsg && <p className="text-red-500 text-sm font-bold">{errorMsg}</p>}
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Nombre Completo</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input 
                      required 
                      type="text" 
                      value={nombre}
                      onChange={e => setNombre(e.target.value)}
                      placeholder="Ej: Juan Pérez" 
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-brand focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">DNI</label>
                  <div className="relative">
                    <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input 
                      required 
                      type="text" 
                      value={dni}
                      onChange={e => setDni(e.target.value)}
                      placeholder="Sin puntos ni espacios" 
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-brand focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">WhatsApp</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input 
                      required 
                      type="tel" 
                      value={telefono}
                      onChange={e => setTelefono(e.target.value)}
                      placeholder="Ej: 1122334455" 
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-brand focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full bg-brand text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-brand/30 hover:brightness-110 transition-all active:scale-95 disabled:opacity-50"
                >
                  {loading ? 'Procesando...' : '¡Reservar Ahora!'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Éxito */}
      {success && (
        <div className="fixed inset-0 bg-brand z-[60] flex items-center justify-center p-6 animate-in fade-in duration-500">
          <div className="text-center text-white max-w-sm">
            <div className="bg-white/20 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8 animate-bounce">
              <CheckCircle className="w-12 h-12 text-white" />
            </div>
            <h3 className="text-4xl font-black mb-4">¡Listo!</h3>
            <p className="text-xl font-medium opacity-90 mb-8">Tu turno fue agendado con éxito. ¡Te esperamos!</p>
            <div className="bg-white/10 p-4 rounded-2xl border border-white/20 backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-widest opacity-70 mb-1">Tu Horario</p>
              <p className="text-2xl font-black">{format(selectedDate, 'd MMMM', { locale: es })} - {selectedSlot}hs</p>
            </div>
          </div>
        </div>
      )}
      {/* Modal de Mis Turnos */}
      {misTurnosOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="p-8">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Mis Turnos</h3>
                  <p className="text-slate-500 font-medium">Gestioná tus reservas activas.</p>
                </div>
                <button onClick={() => setMisTurnosOpen(false)} className="p-2 hover:bg-slate-100 rounded-full transition">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <form onSubmit={fetchMisTurnos} className="mb-6 flex gap-2">
                <input
                  type="text"
                  placeholder="Tu DNI"
                  value={misTurnosDni}
                  onChange={e => setMisTurnosDni(e.target.value)}
                  className="flex-grow px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl outline-none focus:border-brand"
                  required
                />
                <button type="submit" disabled={misTurnosLoading} className="px-6 py-3 bg-brand text-white font-bold rounded-xl hover:brightness-110">
                  <Search className="w-5 h-5" />
                </button>
              </form>

              {misTurnosError && <p className="text-red-500 text-sm font-bold mb-4">{misTurnosError}</p>}

              <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
                {misTurnosLoading ? (
                  <p className="text-slate-400 text-center py-4">Buscando...</p>
                ) : misTurnosList.length === 0 ? (
                  <p className="text-slate-400 text-center py-4">No hay turnos activos para este DNI.</p>
                ) : (
                  misTurnosList.map(t => (
                    <div key={t.id} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex justify-between items-center group">
                      <div>
                        <div className="font-black text-slate-900">
                          {format(parseISO(t.fechaHora), "dd MMM HH:mm", { locale: es })}
                        </div>
                        <div className="text-sm font-medium text-slate-500">{t.servicioNombre}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-brand/10 text-brand uppercase">
                          {t.estado}
                        </span>
                      </div>
                      <button
                        onClick={() => handleCancelMisTurno(t.id)}
                        className="text-red-400 hover:text-red-600 p-2 bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition"
                        title="Cancelar turno"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}

export default PublicBooking;
