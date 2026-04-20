// api.ts
const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5037/api';

let currentTenantId: number | null = null;
export const setTenantId = (id: number | null) => { currentTenantId = id; };


export const getDisponibilidad = async (fecha: string, servicioId: number): Promise<string[]> => {
    const response = await fetch(`${API_URL}/disponibilidad?fecha=${fecha}&servicioId=${servicioId}`, {
        headers: { 'X-Comercio-Id': currentTenantId?.toString() || '0' }
    });

    if (!response.ok) throw new Error('Error al obtener disponibilidad');
    return response.json();
};


export const crearTurno = async (turno: { clienteDni: string, clienteNombre: string, clienteTelefono: string, servicioId: number, profesionalId?: number, fechaHora: string, estado: string }) => {

    const response = await fetch(`${API_URL}/turnos`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'X-Comercio-Id': currentTenantId?.toString() || '0'
        },

        body: JSON.stringify(turno)
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al agendar turno');
    }
    return response.json();
};

export const fetchConToken = async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem('token');
    return fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'X-Comercio-Id': currentTenantId?.toString() || '0'
        }

    });

};
