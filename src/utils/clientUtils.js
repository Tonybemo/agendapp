// Utilidades comunes para gestión de clientes y estado Activo/Inactivo

export const parseContact = (contactRaw) => {
  if (!contactRaw || contactRaw === 'null') {
    return { contactos: [], persona: '', telefono: '', activo: true };
  }
  const str = String(contactRaw).trim();
  if (!str) {
    return { contactos: [], persona: '', telefono: '', activo: true };
  }

  // 1. JSON Array o JSON Object
  if ((str.startsWith('[') && str.endsWith(']')) || (str.startsWith('{') && str.endsWith('}'))) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        const contactos = parsed
          .map(c => ({ persona: String(c.persona || c.name || '').trim(), telefono: String(c.telefono || c.phone || '').trim() }))
          .filter(c => c.persona || c.telefono);
        return {
          contactos,
          persona: contactos[0]?.persona || '',
          telefono: contactos[0]?.telefono || '',
          activo: true
        };
      }
      if (parsed.contactos && Array.isArray(parsed.contactos)) {
        const contactos = parsed.contactos
          .map(c => ({ persona: String(c.persona || c.name || '').trim(), telefono: String(c.telefono || c.phone || '').trim() }))
          .filter(c => c.persona || c.telefono);
        return {
          contactos,
          persona: contactos[0]?.persona || parsed.persona || '',
          telefono: contactos[0]?.telefono || parsed.telefono || '',
          activo: parsed.activo !== undefined ? parsed.activo !== false : true
        };
      }
      if (parsed.persona || parsed.telefono || parsed.name || parsed.phone || parsed.activo !== undefined) {
        const p = String(parsed.persona || parsed.name || '').trim();
        const t = String(parsed.telefono || parsed.phone || '').trim();
        return {
          contactos: (p || t) ? [{ persona: p, telefono: t }] : [],
          persona: p,
          telefono: t,
          activo: parsed.activo !== undefined ? parsed.activo !== false : true
        };
      }
    } catch (e) {}
  }

  // 2. Si es un texto plano, intentamos detectar teléfono por expresión regular
  const phoneMatch = str.match(/(?:\+?\d{1,3}[\s-]?)?\(?\d{2,4}\)?[\s.-]?\d{2,4}[\s.-]?\d{2,4}/);
  if (phoneMatch) {
    const telefono = phoneMatch[0].trim();
    const persona = str.replace(phoneMatch[0], '').replace(/[-–·|(),]/g, '').trim();
    return {
      contactos: [{ persona, telefono }],
      persona,
      telefono,
      activo: true
    };
  }

  return {
    contactos: [{ persona: str, telefono: '' }],
    persona: str,
    telefono: '',
    activo: true
  };
};

/**
 * Determina de forma robusta si un cliente está activo.
 * - Si existe la columna nativa 'activo' en DB, la respeta.
 * - Si está empaquetado en el JSON de 'contact', lo lee.
 * - Por defecto, cualquier cliente sin marca previa es ACTIVO (true).
 */
export const isClienteActivo = (cliente) => {
  if (!cliente) return false;
  if (cliente.activo !== undefined && cliente.activo !== null) {
    return Boolean(cliente.activo);
  }
  const { activo } = parseContact(cliente.contact);
  return activo !== false;
};

/**
 * Prepara el string JSON de contact actualizando su estado activo/inactivo
 */
export const serializeContactWithActivo = (contactRaw, newActivoState) => {
  const parsed = parseContact(contactRaw);
  return JSON.stringify({
    persona: parsed.persona || '',
    telefono: parsed.telefono || '',
    contactos: parsed.contactos || [],
    activo: Boolean(newActivoState)
  });
};
