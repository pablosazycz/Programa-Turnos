/**
 * Limpia un número de teléfono y le aplica el formato internacional de Argentina
 * Ej: "11 2233-4455" -> "5491122334455"
 */
export const formatWhatsAppNumber = (phone: string): string => {
    // Eliminar todo lo que no sea número
    const clean = phone.replace(/\D/g, '');
    
    // Si ya tiene el prefijo 54, lo dejamos
    if (clean.startsWith('54')) return clean;
    
    // Si empieza con 11 o similar (sin 0), asumimos Argentina 549
    // Nota: El 9 en 549 es obligatorio en WA para celulares de Argentina.
    if (clean.length === 10) return `549${clean}`;
    
    return clean;
};
