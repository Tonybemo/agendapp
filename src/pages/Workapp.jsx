import React, { useState, useEffect, useMemo } from 'react';
import { 
  Briefcase, Settings, History, 
  ChevronDown, ChevronRight, Edit3, Trash2, Clock, Car, 
  Search as SearchIcon, Wallet, MoreVertical, 
  Paperclip, Plus, Calendar, X, MapPin, TrendingUp
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isClienteActivo } from '../utils/clientUtils';
import './Workapp.css';

const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const getMonthColor = (month) => {
  const colors = {
    '01': '#0ea5e9', '02': '#8b5cf6', '03': '#10b981', '04': '#f59e0b',
    '05': '#ef4444', '06': '#3b82f6', '07': '#ec4899', '08': '#14b8a6',
    '09': '#f97316', '10': '#6366f1', '11': '#84cc16', '12': '#06b6d4',
    'Enero': '#0ea5e9', 'Febrero': '#8b5cf6', 'Marzo': '#10b981', 'Abril': '#f59e0b',
    'Mayo': '#ef4444', 'Junio': '#3b82f6', 'Julio': '#ec4899', 'Agosto': '#14b8a6',
    'Septiembre': '#f97316', 'Octubre': '#6366f1', 'Noviembre': '#84cc16', 'Diciembre': '#06b6d4',
  };
  return colors[month] || '#7c3aed';
};

const getMonthAbbr = (monthName) => {
  const map = {
    'Enero': 'Ene', 'Febrero': 'Feb', 'Marzo': 'Mar', 'Abril': 'Abr',
    'Mayo': 'May', 'Junio': 'Jun', 'Julio': 'Jul', 'Agosto': 'Ago',
    'Septiembre': 'Sep', 'Octubre': 'Oct', 'Noviembre': 'Nov', 'Diciembre': 'Dic'
  };
  return map[monthName] || (monthName ? monthName.substring(0, 3) : '');
};

const parseJornadaDate = (fechaStr) => {
  if (!fechaStr) return { year: '1970', monthName: 'Enero', timestamp: 0 };
  let y = 1970, mIndex = 0, d = 1;
  if (fechaStr.includes('/')) {
    const parts = fechaStr.split('/');
    d = parseInt(parts[0], 10) || 1;
    mIndex = (parseInt(parts[1], 10) || 1) - 1;
    y = parseInt(parts[2], 10) || 1970;
  } else if (fechaStr.includes('-')) {
    const parts = fechaStr.split('-');
    y = parseInt(parts[0], 10) || 1970;
    mIndex = (parseInt(parts[1], 10) || 1) - 1;
    d = parseInt(parts[2], 10) || 1;
  }
  const dateObj = new Date(y, mIndex, d);
  return {
    year: String(y),
    monthName: monthNames[mIndex] || 'Enero',
    timestamp: dateObj.getTime(),
    dateObj
  };
};

// Strips seconds from time strings like "9:30:00" -> "9:30"
const formatTime = (t) => {
  if (!t) return '-';
  const parts = t.split(':');
  return `${parts[0]}:${parts[1] || '00'}`;
};

// Converts stored hour values like "8.0h", "+1.5h ext", "8:45h", "+0:45h ext", "8:00:00", "07:30" to "HH:MM" display format
const formatHoursDisplay = (val) => {
  if (!val || val === '-') return null;
  let totalMinutes = 0;
  const str = String(val).trim();
  
  // Format: "HH:MM:SS" or "HH:MM" or "8:45h" or "+0:45h ext"
  if (str.includes(':')) {
    const match = str.match(/(\d+):(\d+)/);
    if (match) {
      const h = parseInt(match[1], 10) || 0;
      const m = parseInt(match[2], 10) || 0;
      totalMinutes = h * 60 + m;
    }
  } else {
    // Legacy format: "8.0h", "+1.5h ext", "0.0h", plain decimal number
    const num = parseFloat(str.replace(/[^0-9.\-]/g, '')) || 0;
    totalMinutes = Math.round(num * 60);
  }
  
  if (totalMinutes <= 0) return null;
  
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}:${mins.toString().padStart(2, '0')}`;
};

// Normaliza fechas "DD/MM/YYYY" o "YYYY-MM-DD" al formato ISO que exige la columna date de Supabase.
// Devuelve null si el valor no es una fecha válida (p. ej. "No hay suficientes horas").
const toIsoDate = (val) => {
  if (!val) return null;
  const s = String(val).trim();
  let y, m, d;
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    [d, m, y] = s.split('/');
  } else if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    [y, m, d] = s.substring(0, 10).split('-');
  } else {
    return null;
  }
  const yi = parseInt(y, 10), mi = parseInt(m, 10), di = parseInt(d, 10);
  const dt = new Date(yi, mi - 1, di);
  if (isNaN(dt.getTime()) || dt.getMonth() !== mi - 1 || dt.getDate() !== di) return null;
  return `${yi}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`;
};

// Pastel accent colors for nómina cards
const NOMINA_ACCENTS = [
  { bg: 'linear-gradient(135deg, #dbeafe, #e0e7ff)', border: '#93c5fd' },  // pastel blue
  { bg: 'linear-gradient(135deg, #dcfce7, #d1fae5)', border: '#86efac' },  // pastel green
  { bg: 'linear-gradient(135deg, #ede9fe, #e8e0fe)', border: '#c4b5fd' },  // pastel purple
  { bg: 'linear-gradient(135deg, #fef3c7, #fde68a)', border: '#fbbf24' },  // pastel amber
  { bg: 'linear-gradient(135deg, #fce7f3, #fbcfe8)', border: '#f9a8d4' },  // pastel pink
  { bg: 'linear-gradient(135deg, #ccfbf1, #c7f9e2)', border: '#5eead4' },  // pastel teal
];

// Removed mockNominas

const Workapp = () => {
  const [currentView, setCurrentView] = useState('historial');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);
  
  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tarifaHora, setTarifaHora] = useState(11);
  const [modoOscuro, setModoOscuro] = useState(false);

  // Modals state
  const [modalType, setModalType] = useState(null);
  const [modalData, setModalData] = useState(null);
  
  // Supabase Data
  const [jornadas, setJornadas] = useState([]);
  const [nominas, setNominas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingNominas, setLoadingNominas] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [clientesGlobales, setClientesGlobales] = useState([]);
  
  const [totalRegistros, setTotalRegistros] = useState(0);

  // Accordion
  const [expandedYears, setExpandedYears] = useState({});
  const [expandedMonths, setExpandedMonths] = useState({});


  // Jornadas pill filter state
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState(() => monthNames[new Date().getMonth()]);

  // Nóminas year filter
  const [nominaYearFilter, setNominaYearFilter] = useState(new Date().getFullYear().toString());
  const [showNominaBreakdown, setShowNominaBreakdown] = useState(false);

  // Edit Jornada State
  const [editForm, setEditForm] = useState({});
  const [editParadas, setEditParadas] = useState([]);
  const [editAdjuntoFile, setEditAdjuntoFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Nómina State
  const [nominaAdjuntoFile, setNominaAdjuntoFile] = useState(null);
  const [cuadrarForm, setCuadrarForm] = useState({ importe: '', fechaCierre: '2026-07-26', mes: '', base: '0.00', liquido: '0.00', irpf: '0.00', ss: '0.00' });
  const [prediccion, setPrediccion] = useState(null);

  // ---- Data Fetching ----
  const fetchJornadas = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('workapp_jornadas')
      .select('*')
      .order('fecha', { ascending: false });
    
    if (data) {
      setJornadas(data);
      setTotalRegistros(data.length);
      
      // Auto-set selected year to latest if current selection doesn't exist
      if (data.length > 0) {
        const availableYears = [...new Set(data.map(d => parseJornadaDate(d.fecha).year))].filter(y => y !== '1970' && y !== 'Desconocido');
        if (availableYears.length > 0 && !availableYears.includes(selectedYear) && selectedYear !== 'Todos') {
          setSelectedYear(availableYears[0]);
        }
      }
    }
    setLoading(false);
  };


  const fetchNominas = async () => {
    setLoadingNominas(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase
        .from('workapp_nominas')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (data) {
        setNominas(data);
        if (data.length > 0) {
          const availableYears = [...new Set(data.map(n => {
            const m = (n.mes || '').match(/\d{4}/);
            return m ? m[0] : (n.fecha_cierre ? n.fecha_cierre.substring(0, 4) : null);
          }).filter(Boolean))].sort().reverse();
          if (availableYears.length > 0 && !availableYears.includes(nominaYearFilter) && nominaYearFilter !== 'all') {
            setNominaYearFilter(availableYears[0]);
          }
        }
      }
      if (error) {
        console.error("Error fetching nominas:", error);
        setFetchError(error.message || JSON.stringify(error));
      }
    } catch (err) {
      console.error("Exception fetching nominas:", err);
      setFetchError(err.message || 'Error desconocido');
    }
    setLoadingNominas(false);
  };

  useEffect(() => {
    const fetchClientes = async () => {
      const { data } = await supabase.from('clientes').select('id, name, contact').order('name');
      if (data) setClientesGlobales(data);
    };

    fetchJornadas();
    fetchNominas();
    fetchClientes();
    const handleRefresh = () => {
      fetchJornadas();
      fetchNominas();
    };
    window.addEventListener('refresh-workapp', handleRefresh);
    return () => window.removeEventListener('refresh-workapp', handleRefresh);
  }, []);

  // ---- Computed Data for Pill Navigation & Bento Grid ----
  const yearsData = useMemo(() => {
    const yearsMap = {};
    const currentYear = new Date().getFullYear().toString();
    const currentMonth = monthNames[new Date().getMonth()];

    jornadas.forEach(j => {
      const { year, monthName } = parseJornadaDate(j.fecha);
      if (year === '1970' || year === 'Desconocido') return;
      if (!yearsMap[year]) {
        yearsMap[year] = { year, count: 0, monthsMap: {} };
      }
      yearsMap[year].count++;
      if (!yearsMap[year].monthsMap[monthName]) {
        yearsMap[year].monthsMap[monthName] = { month: monthName, count: 0 };
      }
      yearsMap[year].monthsMap[monthName].count++;
    });

    if (!yearsMap[currentYear]) {
      yearsMap[currentYear] = { year: currentYear, count: 0, monthsMap: {} };
    }
    if (!yearsMap[currentYear].monthsMap[currentMonth]) {
      yearsMap[currentYear].monthsMap[currentMonth] = { month: currentMonth, count: 0 };
    }

    const sortedYears = Object.keys(yearsMap)
      .sort((a, b) => parseInt(b) - parseInt(a))
      .map(yKey => {
        const yItem = yearsMap[yKey];
        const sortedMonths = Object.keys(yItem.monthsMap)
          .sort((a, b) => monthNames.indexOf(b) - monthNames.indexOf(a))
          .map(mKey => yItem.monthsMap[mKey]);
        return { year: yKey, count: yItem.count, months: sortedMonths };
      });

    return sortedYears;
  }, [jornadas]);

  const activeYearData = useMemo(() => {
    if (selectedYear === 'Todos') return null;
    return yearsData.find(y => y.year === selectedYear);
  }, [yearsData, selectedYear]);

  const filteredJornadas = useMemo(() => {
    return jornadas.filter(j => {
      const { year, monthName } = parseJornadaDate(j.fecha);

      // 1. Year filter
      if (selectedYear !== 'Todos' && year !== selectedYear) return false;

      // 2. Month filter
      if (selectedMonth !== 'Todos' && monthName !== selectedMonth) return false;

      // 3. Search query
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        let paradasStr = '';
        if (typeof j.paradas === 'string') {
          paradasStr = j.paradas.toLowerCase();
        } else if (Array.isArray(j.paradas)) {
          paradasStr = j.paradas.join(' ').toLowerCase();
        }
        const fechaStr = (j.fecha || '').toLowerCase();
        const matriculaStr = (j.matricula || '').toLowerCase();

        return (
          fechaStr.includes(q) ||
          matriculaStr.includes(q) ||
          paradasStr.includes(q)
        );
      }

      return true;
    }).sort((a, b) => {
      return parseJornadaDate(b.fecha).timestamp - parseJornadaDate(a.fecha).timestamp;
    });
  }, [jornadas, selectedYear, selectedMonth, searchQuery]);

  const metricsSummary = useMemo(() => {
    let totalMinutesTrabajadas = 0;
    let totalMinutesExtras = 0;

    filteredJornadas.forEach(j => {
      const hDisp = formatHoursDisplay(j.horas_calculadas);
      if (hDisp) {
        const [h, m] = hDisp.split(':').map(Number);
        totalMinutesTrabajadas += (h * 60 + m);
      }
      const hExtDisp = formatHoursDisplay(j.horas_extras);
      if (hExtDisp) {
        const [h, m] = hExtDisp.split(':').map(Number);
        totalMinutesExtras += (h * 60 + m);
      }
    });

    const hTrab = Math.floor(totalMinutesTrabajadas / 60);
    const mTrab = totalMinutesTrabajadas % 60;
    const hExt = Math.floor(totalMinutesExtras / 60);
    const mExt = totalMinutesExtras % 60;

    return {
      totalHoras: `${hTrab}h${mTrab > 0 ? ' ' + mTrab + 'm' : ''}`,
      totalExtras: `${hExt}h${mExt > 0 ? ' ' + mExt + 'm' : ''}`,
      hasExtras: totalMinutesExtras > 0
    };
  }, [filteredJornadas]);

  const nominaYearsData = useMemo(() => {
    const yearCounts = {};
    nominas.forEach(n => {
      const match = (n.mes || '').match(/\d{4}/);
      const y = match ? match[0] : (n.fecha_cierre ? n.fecha_cierre.substring(0, 4) : null);
      if (y) {
        yearCounts[y] = (yearCounts[y] || 0) + 1;
      }
    });
    return Object.keys(yearCounts).sort().reverse().map(year => ({
      year,
      count: yearCounts[year]
    }));
  }, [nominas]);



  const handleDelete = async (id) => {
    if (window.confirm('¿Eliminar este registro permanentemente?')) {
      const { error } = await supabase.from('workapp_jornadas').delete().eq('id', id);
      if (!error) fetchJornadas();
      else window.__toast?.error('Error al eliminar: ' + error.message);
    }
    setActiveMenuId(null);
  };

  const handleDeleteNomina = async (id) => {
    if (window.confirm('¿Eliminar esta nómina permanentemente?')) {
      const { error } = await supabase.from('workapp_nominas').delete().eq('id', id);
      if (!error) fetchNominas();
      else window.__toast?.error('Error al eliminar nómina: ' + error.message);
    }
  };

  const handleOpenEditNomina = (nom) => {
    setCuadrarForm({
      importe: nom.total_extra ? nom.total_extra.replace(' €', '') : '',
      fechaCierre: nom.fecha_cierre || '',
      mes: nom.mes || '',
      base: nom.base ? nom.base.replace(' €', '') : '0.00',
      liquido: nom.liquido ? nom.liquido.replace(' €', '') : '0.00',
      irpf: nom.irpf ? nom.irpf.replace(' €', '') : '0.00',
      ss: nom.ss ? nom.ss.replace(' €', '') : '0.00'
    });
    setPrediccion({
      inicio_estimado: nom.fecha_inicio_rango || '',
      suma_interna: '',
      rango: nom.rango || ''
    });
    setNominaAdjuntoFile(null);
    setModalType('edit-nomina');
    setModalData(nom);
  };

  const handleSaveNomina = async () => {
    setIsSaving(true);
    let finalAdjuntoUrl = modalData?.adjunto || null;
    
    if (nominaAdjuntoFile) {
      const fileExt = nominaAdjuntoFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `workapp/nominas/${fileName}`;
      
      const { error: uploadError } = await supabase.storage.from('adjuntos').upload(filePath, nominaAdjuntoFile);
        
      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from('adjuntos').getPublicUrl(filePath);
        finalAdjuntoUrl = publicUrlData.publicUrl;
      }
    }
    
    const payload = {
      mes: cuadrarForm.mes || 'Sin especificar',
      rango: prediccion?.rango || '',
      fecha_cierre: toIsoDate(cuadrarForm.fechaCierre),
      fecha_inicio_rango: toIsoDate(prediccion?.inicio_estimado),
      total_extra: cuadrarForm.importe + ' €',
      base: cuadrarForm.base + ' €',
      liquido: cuadrarForm.liquido + ' €',
      irpf: cuadrarForm.irpf + ' €',
      ss: cuadrarForm.ss + ' €',
      adjunto: finalAdjuntoUrl
    };

    let error;
    if (modalType === 'edit-nomina' && modalData) {
      const res = await supabase.from('workapp_nominas').update(payload).eq('id', modalData.id);
      error = res.error;
    } else {
      const res = await supabase.from('workapp_nominas').insert([payload]);
      error = res.error;
    }

    setIsSaving(false);
    if (!error) {
      setModalType(null);
      setNominaAdjuntoFile(null);
      fetchNominas();
    } else {
      window.__toast?.error("Error guardando la nómina: " + error.message);
    }
  };

  const handleOpenEdit = (jornada) => {
    let fechaInput = jornada.fecha || '';
    if (fechaInput.includes('/')) {
      const parts = fechaInput.split('/');
      fechaInput = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    let parsedParadas = [];
    if (typeof jornada.paradas === 'string') {
      try {
        const parsed = JSON.parse(jornada.paradas);
        if (Array.isArray(parsed)) {
          parsedParadas = parsed;
        } else {
          parsedParadas = [jornada.paradas];
        }
      } catch (e) {
        parsedParadas = jornada.paradas.split(/[,-]+/).map(p => p.trim()).filter(p => p !== '');
      }
    } else if (Array.isArray(jornada.paradas)) {
      parsedParadas = jornada.paradas;
    }

    setEditForm({
      id: jornada.id,
      fecha: fechaInput,
      hora_inicio: jornada.hora_inicio,
      hora_fin: jornada.hora_fin,
      matricula: jornada.matricula,
      adjunto: jornada.adjunto
    });
    setEditParadas(parsedParadas);
    setEditAdjuntoFile(null);
    setModalType('edit-jornada');
    setModalData(jornada);
  };

  const handleSaveEdit = async () => {
    setIsSaving(true);
    // Recalculate hours
    const [hI, mI] = (editForm.hora_inicio || '07:00').split(':').map(Number);
    const [hF, mF] = (editForm.hora_fin || '15:00').split(':').map(Number);
    const totalMinutos = (hF * 60 + mF) - (hI * 60 + mI);
    const hCalc = Math.floor(totalMinutos / 60);
    const mCalc = totalMinutos % 60;
    const horasCalc = `${hCalc}:${String(mCalc).padStart(2, '0')}h`;

    let fechaToCalc = editForm.fecha; // Está en formato YYYY-MM-DD del input
    const [y, m, d] = fechaToCalc.split('-');
    const dateObj = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
    const dayOfWeek = dateObj.getDay();
    
    let minutosBase = 8 * 60;
    if (dayOfWeek >= 1 && dayOfWeek <= 4) {
      minutosBase = 8 * 60; // Lunes a Jueves
    } else if (dayOfWeek === 5) {
      minutosBase = 6.5 * 60; // Viernes
    } else {
      minutosBase = 0; // Sábado y Domingo
    }

    const minutosExtras = Math.max(0, totalMinutos - minutosBase);
    const hExt = Math.floor(minutosExtras / 60);
    const mExt = minutosExtras % 60;
    const horasExtras = minutosExtras > 0 ? `+${hExt}:${String(mExt).padStart(2, '0')}h ext` : '0:00h';

    let fechaGuardar = editForm.fecha;
    if (fechaGuardar && fechaGuardar.includes('-')) {
      const parts = fechaGuardar.split('-');
      fechaGuardar = `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    let finalAdjuntoUrl = editForm.adjunto;
    if (editAdjuntoFile) {
      const fileExt = editAdjuntoFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `workapp/${fileName}`;
      
      const { error: uploadError } = await supabase.storage.from('adjuntos').upload(filePath, editAdjuntoFile);
        
      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from('adjuntos').getPublicUrl(filePath);
        finalAdjuntoUrl = publicUrlData.publicUrl;
      }
    }

    const { error } = await supabase.from('workapp_jornadas').update({
      fecha: fechaGuardar,
      hora_inicio: editForm.hora_inicio,
      hora_fin: editForm.hora_fin,
      matricula: editForm.matricula,
      paradas: editParadas,
      horas_calculadas: horasCalc,
      horas_extras: horasExtras,
      adjunto: finalAdjuntoUrl
    }).eq('id', editForm.id);

    setIsSaving(false);
    if (!error) {
      setModalType(null);
      fetchJornadas();
    } else {
      window.__toast?.error('Error al actualizar: ' + error.message);
    }
  };

  const calculateInicio = () => {
    if (!cuadrarForm.importe || parseFloat(cuadrarForm.importe) <= 0) return;
    if (!cuadrarForm.fechaCierre) {
      window.__toast?.success("Por favor, selecciona la fecha de cierre.");
      return;
    }
    
    const targetExtraHours = parseFloat(cuadrarForm.importe) / tarifaHora;
    let accumulatedHours = 0;
    let startDate = '';
    
    const [fcY, fcM, fcD] = cuadrarForm.fechaCierre.split('-');
    const fechaCierreObj = new Date(parseInt(fcY), parseInt(fcM) - 1, parseInt(fcD));
    
    const jornadasAnteriores = jornadas.filter(j => {
      if (!j.fecha) return false;
      let jDate;
      if (j.fecha.includes('/')) {
          const [jd, jm, jy] = j.fecha.split('/');
          jDate = new Date(parseInt(jy), parseInt(jm) - 1, parseInt(jd));
      } else if (j.fecha.includes('-')) {
          const [jy, jm, jd] = j.fecha.split('-');
          jDate = new Date(parseInt(jy), parseInt(jm) - 1, parseInt(jd));
      } else {
          return false;
      }
      return jDate <= fechaCierreObj;
    }).sort((a, b) => {
      let dateA, dateB;
      if (a.fecha.includes('/')) { const p = a.fecha.split('/'); dateA = new Date(p[2], p[1]-1, p[0]); }
      else { const p = a.fecha.split('-'); dateA = new Date(p[0], p[1]-1, p[2]); }
      if (b.fecha.includes('/')) { const p = b.fecha.split('/'); dateB = new Date(p[2], p[1]-1, p[0]); }
      else { const p = b.fecha.split('-'); dateB = new Date(p[0], p[1]-1, p[2]); }
      return dateB - dateA;
    });

    for (const j of jornadasAnteriores) {
      let extraNum = 0;
      const val = String(j.horas_extras || '0').trim();
      if (val.includes(':')) {
        // Handle "HH:MM:SS" or "HH:MM" format, possibly with leading "+"
        const cleaned = val.replace(/^\+/, '');
        const parts = cleaned.split(':');
        extraNum = Math.abs(parseInt(parts[0], 10) || 0) + (parseInt(parts[1], 10) || 0) / 60;
      } else {
        // Handle "+1.5h ext", "0.0h", plain number — strip everything except digits, dot, minus
        extraNum = Math.abs(parseFloat(val.replace(/[^0-9.\-]/g, '')) || 0);
      }

      if (extraNum > 0) {
        accumulatedHours += extraNum;
        startDate = j.fecha;
      }
      
      if (accumulatedHours >= targetExtraHours) {
         break;
      }
    }
    
    setPrediccion({
      inicio_estimado: startDate || 'No hay suficientes horas',
      suma_interna: (accumulatedHours * tarifaHora).toFixed(2),
      rango: startDate ? `${startDate} - ${fechaCierreObj.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''
    });

    if (startDate && !cuadrarForm.mes) {
      const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      setCuadrarForm(prev => ({ ...prev, mes: `${meses[fechaCierreObj.getMonth()]} de ${fechaCierreObj.getFullYear()}` }));
    }
  };



  const toggleMenu = (id) => {
    setActiveMenuId(activeMenuId === id ? null : id);
  };

  const formatFechaDisplay = (fecha) => {
    if (!fecha) return fecha;
    let d, m, y;
    if (fecha.includes('/')) {
      const parts = fecha.split('/');
      d = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      y = parseInt(parts[2], 10);
    } else if (fecha.includes('-')) {
      const parts = fecha.split('-');
      y = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      d = parseInt(parts[2], 10);
    } else {
      return fecha;
    }
    const date = new Date(y, m, d);
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return `${dias[date.getDay()]}, ${d} ${meses[m]} ${y}`;
  };

  // ---- Renders ----
  const renderHeader = () => (
    <header className="workapp-header">
      <div className="wa-logo-container">
        <div className="wa-logo-icon">
          <Briefcase size={20} color="var(--bg-card)" />
        </div>
        <div className="wa-logo-text">
          <h1>WorkApp <span className="wa-version">v1.3</span></h1>
        </div>
      </div>
      <div className="wa-header-actions">
        <button className="icon-btn-round" onClick={() => setIsSettingsOpen(true)} title="Configuración de tarifas"><Settings size={18}/></button>
      </div>

    </header>
  );

  const renderHistorial = () => {
    return (
      <div className="wa-historial animate-fade-in">
        {/* 1. Page Header with Title and Search */}
        <div className="wa-header-row">
          <div className="wa-page-title-block">
            <h2>Historial de Jornadas</h2>
            <span className="wa-page-subtitle">Registro y cálculo de horas laborales</span>
          </div>

          <div className="wa-search-box">
            <SearchIcon size={18} color="var(--accent-workapp, #7c3aed)" />
            <input 
              type="text" 
              placeholder="Buscar por ruta, cliente o matrícula..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button 
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Limpiar búsqueda"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* 2. Year Pills Row */}
        <div className="wa-pills-row wa-years-row">
          <button 
            type="button" 
            className={`wa-pill-year ${selectedYear === 'Todos' ? 'active' : ''}`}
            onClick={() => { setSelectedYear('Todos'); setSelectedMonth('Todos'); }}
          >
            <span>Todos los años</span>
            <span className="wa-pill-badge">{jornadas.length}</span>
          </button>
          {yearsData.map(yData => (
            <button 
              key={yData.year}
              type="button" 
              className={`wa-pill-year ${selectedYear === yData.year ? 'active' : ''}`}
              onClick={() => {
                setSelectedYear(yData.year);
                if (yData.year === new Date().getFullYear().toString()) {
                  setSelectedMonth(monthNames[new Date().getMonth()]);
                } else {
                  setSelectedMonth('Todos');
                }
              }}
            >
              <span>{yData.year}</span>
              <span className="wa-pill-badge">{yData.count}</span>
            </button>
          ))}
        </div>

        {/* 3. Month Pills Row */}
        <div className="wa-pills-row wa-months-row animate-fade-in">
          <button 
            type="button" 
            className={`wa-pill-month ${selectedMonth === 'Todos' ? 'active' : ''}`}
            onClick={() => setSelectedMonth('Todos')}
            style={{ '--month-color': '#7c3aed' }}
          >
            <span>Todos los meses</span>
          </button>

          {activeYearData ? (
            activeYearData.months.map(mGroup => (
              <button 
                key={mGroup.month}
                type="button" 
                className={`wa-pill-month ${selectedMonth === mGroup.month ? 'active' : ''}`}
                style={{ '--month-color': getMonthColor(mGroup.month) }}
                onClick={() => setSelectedMonth(mGroup.month)}
                title={`${mGroup.month} (${mGroup.count} jornadas)`}
              >
                <span className="wa-month-name">{getMonthAbbr(mGroup.month)}</span>
                <span className="wa-month-badge">{mGroup.count}</span>
              </button>
            ))
          ) : (
            monthNames.map(mName => (
              <button 
                key={mName}
                type="button" 
                className={`wa-pill-month ${selectedMonth === mName ? 'active' : ''}`}
                style={{ '--month-color': getMonthColor(mName) }}
                onClick={() => setSelectedMonth(mName)}
              >
                <span className="wa-month-name">{getMonthAbbr(mName)}</span>
              </button>
            ))
          )}
        </div>

        {/* 4. Toolbar con Métricas Rápidas del Filtro */}
        <div className="wa-toolbar-metrics">
          <div className="wa-toolbar-left">
            <span className="wa-toolbar-count">
              Mostrando <strong>{filteredJornadas.length}</strong> {filteredJornadas.length === 1 ? 'jornada' : 'jornadas'}
            </span>
            {searchQuery && (
              <button 
                type="button" 
                className="wa-btn-clear-search"
                onClick={() => setSearchQuery('')}
              >
                <X size={13} /> Quitar filtro de texto
              </button>
            )}
          </div>

          <div className="wa-toolbar-chips">
            <div className="wa-chip-metric base">
              <Clock size={14} color="#6d28d9" />
              <span>{metricsSummary.totalHoras} trabajadas</span>
            </div>
            {metricsSummary.hasExtras && (
              <div className="wa-chip-metric extras">
                <TrendingUp size={14} color="#f43f5e" />
                <span><strong>+{metricsSummary.totalExtras}</strong> extras</span>
              </div>
            )}
          </div>
        </div>

        {/* 5. Cards Grid (Bento Grid) */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
            Cargando jornadas...
          </div>
        ) : filteredJornadas.length === 0 ? (
          <div className="wa-empty-state animate-fade-in">
            <Briefcase size={44} color="var(--text-faint)" />
            <h3>No se encontraron jornadas</h3>
            <p>
              {searchQuery 
                ? 'Prueba a cambiar el término de búsqueda.' 
                : `No hay jornadas registradas en ${selectedMonth !== 'Todos' ? selectedMonth : 'este periodo'}${selectedYear !== 'Todos' ? ` de ${selectedYear}` : ''}.`}
            </p>
            {selectedMonth !== 'Todos' && (
              <button
                type="button"
                className="wa-btn-clear-search"
                style={{ marginTop: '12px', padding: '8px 18px', fontSize: '0.88rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-pill)', background: 'var(--bg-card-hover)', color: 'var(--text-main)', cursor: 'pointer' }}
                onClick={() => setSelectedMonth('Todos')}
              >
                Ver todos los meses {selectedYear !== 'Todos' ? `de ${selectedYear}` : ''}
              </button>
            )}
          </div>
        ) : (
          <div className="wa-cards-grid animate-fade-in">
            {filteredJornadas.map(reg => {
              let finalParadas = [];
              if (typeof reg.paradas === 'string') {
                try {
                  const parsed = JSON.parse(reg.paradas);
                  if (Array.isArray(parsed)) finalParadas = parsed;
                  else finalParadas = [reg.paradas.trim()];
                } catch(e) {
                  if (reg.paradas.trim() !== '') {
                    finalParadas = reg.paradas.split(/[,-]+/).map(p => p.trim()).filter(p => p !== '');
                  }
                }
              } else if (Array.isArray(reg.paradas)) {
                finalParadas = reg.paradas;
              }

              return (
                <div key={reg.id} className="wa-card">
                  {/* Cabecera con velo tenue (soft violet/indigo tint) */}
                  <div className="wa-card-top">
                    <div className="wa-card-date-group">
                      <Calendar size={14} color="#ffffff" />
                      <span className="wa-date-pill">{formatFechaDisplay(reg.fecha)}</span>
                    </div>

                    <div className="wa-hours-group">
                      <span className="wa-hour-pill base" title="Horas calculadas de la jornada">
                        <Clock size={12} />
                        {formatHoursDisplay(reg.horas_calculadas) || '?'}h
                      </span>
                      {formatHoursDisplay(reg.horas_extras) && (
                        <span className="wa-hour-pill extra" title="Horas extras realizadas">
                          +{formatHoursDisplay(reg.horas_extras)}h ext
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Cuerpo de la tarjeta */}
                  <div className="wa-card-body">
                    {/* Paradas / Destinos */}
                    {finalParadas.length > 0 ? (
                      <div className="wa-paradas-wrap">
                        <div className="wa-paradas-grid">
                          {finalParadas.map((parada, idx) => (
                            <span key={idx} className="wa-parada-pill">
                              <MapPin size={12} color="#7c3aed" /> {parada}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="wa-no-paradas">
                        <span>Sin paradas registradas</span>
                      </div>
                    )}

                    {/* Horario y Matrícula */}
                    <div className="wa-meta-row">
                      <span className="wa-meta-item">
                        <Clock size={13} color="var(--text-muted)" />
                        {formatTime(reg.hora_inicio)} - {formatTime(reg.hora_fin)}
                      </span>
                      {reg.matricula && (
                        <span className="wa-meta-item wa-matricula-chip">
                          <Car size={13} color="var(--text-muted)" />
                          {reg.matricula}
                        </span>
                      )}
                    </div>

                    {/* Pie de tarjeta: Adjunto + Acciones */}
                    <div className="wa-card-footer">
                      <div>
                        {reg.adjunto ? (
                          <a 
                            href={reg.adjunto} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="wa-btn-attachment"
                            title="Ver albarán / archivo adjunto"
                          >
                            <Paperclip size={14} /> Albarán
                          </a>
                        ) : null}
                      </div>

                      <div className="wa-card-actions">
                        <button 
                          type="button"
                          className="wa-action-icon edit" 
                          onClick={() => handleOpenEdit(reg)}
                          title="Editar jornada"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button 
                          type="button"
                          className="wa-action-icon delete" 
                          onClick={() => handleDelete(reg.id)}
                          title="Eliminar jornada"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };




  const renderNominas = () => (
    <div className="wa-estadisticas animate-fade-in">
      <div className="wa-page-header" style={{marginBottom: '32px'}}>
        <h2>Mis Nóminas</h2>
        <button className="wa-btn-cuadrar" onClick={() => { 
          setCuadrarForm({ importe: '', fechaCierre: '', mes: '', base: '0.00', liquido: '0.00', irpf: '0.00', ss: '0.00' });
          setPrediccion(null);
          setNominaAdjuntoFile(null);
          setModalType('cuadrar'); 
          setModalData(null); 
        }}>
          <Plus size={20} /> CUADRAR
        </button>
      </div>

      {/* Year Pills for Nóminas */}
      <div className="wa-pills-row wa-years-row" style={{ marginBottom: '22px' }}>
        <button 
          type="button" 
          className={`wa-pill-year ${nominaYearFilter === 'all' ? 'active' : ''}`}
          onClick={() => setNominaYearFilter('all')}
        >
          <span>Todos los años</span>
          <span className="wa-pill-badge">{nominas.length}</span>
        </button>
        {nominaYearsData.map(yData => (
          <button 
            key={yData.year}
            type="button" 
            className={`wa-pill-year ${nominaYearFilter === yData.year ? 'active' : ''}`}
            onClick={() => setNominaYearFilter(yData.year)}
          >
            <span>{yData.year}</span>
            <span className="wa-pill-badge">{yData.count}</span>
          </button>
        ))}
      </div>

      {fetchError && (
        <div style={{background: 'var(--color-error-light)', border: '1px solid var(--color-danger)', color: 'var(--color-danger)', padding: '16px', borderRadius: 'var(--radius-sm)', textAlign: 'center', fontWeight: 'bold', marginBottom: '16px'}}>
          Error de conexión: {fetchError}
          <br/><small>Por favor, haz una captura de este error.</small>
        </div>
      )}

      {loadingNominas ? (
        <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>Cargando nóminas...</div>
      ) : (() => {
        const monthOrder = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        let filteredNominas = nominaYearFilter === 'all' 
          ? [...nominas] 
          : nominas.filter(n => (n.mes || '').includes(nominaYearFilter) || (n.fecha_cierre || '').startsWith(nominaYearFilter));
        filteredNominas.sort((a, b) => {
          const extractYear = (m) => { const match = (m || '').match(/\d{4}/); return match ? parseInt(match[0]) : 0; };
          const extractMonth = (m) => { const name = (m || '').split(' ')[0]; return monthOrder.indexOf(name); };
          const yDiff = extractYear(b.mes) - extractYear(a.mes);
          if (yDiff !== 0) return yDiff;
          return extractMonth(b.mes) - extractMonth(a.mes);
        });
        return filteredNominas.length === 0 ? (
          <div className="wa-empty-state animate-fade-in">
            <Wallet size={44} color="var(--text-faint)" />
            <h3>No hay nóminas registradas</h3>
            <p>{nominas.length === 0 
              ? 'Pulsa el botón CUADRAR para añadir la primera.'
              : `No se encontraron nóminas para el año ${nominaYearFilter}.`}</p>
          </div>
        ) : (() => {
          const parseMoney = (val) => {
            if (val === null || val === undefined || val === '') return 0;
            let s = String(val).replace(/[€$\s]/g, '').trim();
            if (!s) return 0;
            if (s.includes('.') && s.includes(',')) {
              if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
                s = s.replace(/\./g, '').replace(',', '.');
              } else {
                s = s.replace(/,/g, '');
              }
            } else if (s.includes(',')) {
              s = s.replace(',', '.');
            }
            const num = parseFloat(s);
            return isNaN(num) ? 0 : num;
          };

          const fmtEuro = (num) =>
            (Number(num) || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

          const count = filteredNominas.length;
          let sumBase = 0;
          let sumLiquido = 0;
          let sumIrpf = 0;
          let sumSs = 0;
          let sumExtra = 0;

          filteredNominas.forEach(n => {
            sumBase += parseMoney(n.base);
            sumLiquido += parseMoney(n.liquido);
            sumIrpf += parseMoney(n.irpf);
            sumSs += parseMoney(n.ss);
            sumExtra += parseMoney(n.total_extra);
          });

          const avgLiquido = count > 0 ? sumLiquido / count : 0;
          const avgBase = count > 0 ? sumBase / count : 0;
          const irpfPct = sumBase > 0 ? ((sumIrpf / sumBase) * 100).toFixed(1) : '0.0';
          const ssPct = sumBase > 0 ? ((sumSs / sumBase) * 100).toFixed(1) : '0.0';
          const extraPct = sumLiquido > 0 ? ((sumExtra / sumLiquido) * 100).toFixed(1) : '0.0';

          // Chronological order (Enero -> Diciembre) for the breakdown table
          const chronologicalNominas = [...filteredNominas].reverse();

          return (
            <>
              {/* Panel de Resumen Anual y Fiscal (Renta / IRPF) */}
              <div className="wa-fiscal-summary-card animate-fade-in">
                <div className="wa-fiscal-header">
                  <div className="wa-fiscal-title-group">
                    <div className="wa-fiscal-icon-badge">
                      <TrendingUp size={20} />
                    </div>
                    <div>
                      <h3>
                        Resumen Anual y Fiscal · {nominaYearFilter === 'all' ? 'Histórico Total' : `Ejercicio ${nominaYearFilter}`}
                      </h3>
                      <p>
                        {count} {count === 1 ? 'nómina computada' : 'nóminas computadas'} · Datos acumulados para declaración de la Renta (IRPF)
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`wa-btn-breakdown-toggle ${showNominaBreakdown ? 'active' : ''}`}
                    onClick={() => setShowNominaBreakdown(prev => !prev)}
                  >
                    <span>{showNominaBreakdown ? 'Ocultar tabla mes a mes' : 'Ver tabla desglose mes a mes'}</span>
                    <ChevronDown
                      size={16}
                      style={{
                        transform: showNominaBreakdown ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease'
                      }}
                    />
                  </button>
                </div>

                {/* Grid de 5 KPIs Fiscales */}
                <div className="wa-fiscal-kpi-grid">
                  {/* 1. Líquido Total */}
                  <div className="wa-fiscal-kpi kpi-liquido">
                    <div className="wa-fiscal-kpi-top">
                      <span className="wa-fiscal-kpi-label">Líquido Total Cobrado (Neto)</span>
                      <span className="wa-fiscal-kpi-tag tag-green">Neto anual</span>
                    </div>
                    <div className="wa-fiscal-kpi-value val-green">{fmtEuro(sumLiquido)}</div>
                    <div className="wa-fiscal-kpi-sub">
                      Media mensual: <strong>{fmtEuro(avgLiquido)}</strong> / nómina
                    </div>
                  </div>

                  {/* 2. Base Imponible */}
                  <div className="wa-fiscal-kpi kpi-base">
                    <div className="wa-fiscal-kpi-top">
                      <span className="wa-fiscal-kpi-label">Suma Bases Imponibles (Bruto)</span>
                      <span className="wa-fiscal-kpi-tag tag-indigo">Casilla Renta</span>
                    </div>
                    <div className="wa-fiscal-kpi-value val-indigo">{fmtEuro(sumBase)}</div>
                    <div className="wa-fiscal-kpi-sub">
                      Media bruta: <strong>{fmtEuro(avgBase)}</strong> / nómina
                    </div>
                  </div>

                  {/* 3. Retenciones IRPF */}
                  <div className="wa-fiscal-kpi kpi-irpf">
                    <div className="wa-fiscal-kpi-top">
                      <span className="wa-fiscal-kpi-label">Total Retenciones IRPF</span>
                      <span className="wa-fiscal-kpi-tag tag-rose">{irpfPct}% medio</span>
                    </div>
                    <div className="wa-fiscal-kpi-value val-rose">{fmtEuro(sumIrpf)}</div>
                    <div className="wa-fiscal-kpi-sub">
                      Retención media aplicada: <strong>{irpfPct}%</strong> s/ base
                    </div>
                  </div>

                  {/* 4. Seguridad Social */}
                  <div className="wa-fiscal-kpi kpi-ss">
                    <div className="wa-fiscal-kpi-top">
                      <span className="wa-fiscal-kpi-label">Total Seguridad Social</span>
                      <span className="wa-fiscal-kpi-tag tag-amber">Gasto deducible</span>
                    </div>
                    <div className="wa-fiscal-kpi-value val-amber">{fmtEuro(sumSs)}</div>
                    <div className="wa-fiscal-kpi-sub">
                      Cotización acumulada: <strong>{ssPct}%</strong> s/ base
                    </div>
                  </div>

                  {/* 5. Horas Extras */}
                  <div className="wa-fiscal-kpi kpi-extras">
                    <div className="wa-fiscal-kpi-top">
                      <span className="wa-fiscal-kpi-label">Total Horas Extras Cobradas</span>
                      <span className="wa-fiscal-kpi-tag tag-purple">{extraPct}% del neto</span>
                    </div>
                    <div className="wa-fiscal-kpi-value val-purple">{fmtEuro(sumExtra)}</div>
                    <div className="wa-fiscal-kpi-sub">
                      Media extras: <strong>{fmtEuro(count > 0 ? sumExtra / count : 0)}</strong> / nómina
                    </div>
                  </div>
                </div>

                {/* Tabla Desglose Mes a Mes (Desplegable) */}
                {showNominaBreakdown && (
                  <div className="wa-fiscal-table-wrap animate-fade-in">
                    <table className="wa-fiscal-table">
                      <thead>
                        <tr>
                          <th>Mes / Periodo</th>
                          <th className="num">Base Imponible</th>
                          <th className="num">Retención IRPF</th>
                          <th className="num">% IRPF</th>
                          <th className="num">Seg. Social</th>
                          <th className="num">Horas Extras</th>
                          <th className="num">Líquido a Cobrar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chronologicalNominas.map(n => {
                          const b = parseMoney(n.base);
                          const l = parseMoney(n.liquido);
                          const i = parseMoney(n.irpf);
                          const s = parseMoney(n.ss);
                          const ex = parseMoney(n.total_extra);
                          const rowIrpfPct = b > 0 ? ((i / b) * 100).toFixed(1) + '%' : '-';
                          return (
                            <tr key={n.id}>
                              <td>
                                <strong>{n.mes}</strong>
                                {n.rango && <span className="wa-table-subrange">{n.rango}</span>}
                              </td>
                              <td className="num">{fmtEuro(b)}</td>
                              <td className="num text-rose">{fmtEuro(i)}</td>
                              <td className="num">
                                <span className="wa-table-pct-pill">{rowIrpfPct}</span>
                              </td>
                              <td className="num text-amber">{fmtEuro(s)}</td>
                              <td className="num text-purple">{fmtEuro(ex)}</td>
                              <td className="num text-green"><strong>{fmtEuro(l)}</strong></td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td>TOTAL ({count} {count === 1 ? 'MES' : 'MESES'})</td>
                          <td className="num">{fmtEuro(sumBase)}</td>
                          <td className="num text-rose">{fmtEuro(sumIrpf)}</td>
                          <td className="num">
                            <span className="wa-table-pct-pill">{irpfPct}%</span>
                          </td>
                          <td className="num text-amber">{fmtEuro(sumSs)}</td>
                          <td className="num text-purple">{fmtEuro(sumExtra)}</td>
                          <td className="num text-green">{fmtEuro(sumLiquido)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              <div className="wa-nominas-grid animate-fade-in">
                {filteredNominas.map((nom, idx) => (
              <div key={nom.id} className="wa-nomina-card">
                <div className="wa-nom-header" style={{
                  background: NOMINA_ACCENTS[idx % NOMINA_ACCENTS.length].bg,
                  borderBottom: `2px solid ${NOMINA_ACCENTS[idx % NOMINA_ACCENTS.length].border}`
                }}>
                  <div className="wa-nom-title">
                    <h3>{nom.mes}</h3>
                    <p><Calendar size={14}/> {nom.rango}</p>
                  </div>
                  <div className="wa-nom-total">
                    <h3>{nom.total_extra}</h3>
                    <p>Total Horas Extra</p>
                  </div>
                </div>
                
                <div className="wa-nom-grid">
                  <div className="wa-nom-item">
                    <label>Base Imponible</label>
                    <strong>{nom.base}</strong>
                  </div>
                  <div className="wa-nom-item">
                    <label>Líquido a Cobrar</label>
                    <strong className="green">{nom.liquido}</strong>
                  </div>
                  <div className="wa-nom-item">
                    <label>IRPF</label>
                    <strong className="red">{nom.irpf}</strong>
                  </div>
                  <div className="wa-nom-item">
                    <label>Seguridad Social</label>
                    <strong className="red">{nom.ss}</strong>
                  </div>
                </div>

                <div className="wa-nom-footer">
                  {nom.adjunto ? (
                    <a href={nom.adjunto} target="_blank" rel="noopener noreferrer" className="wa-btn-archivo" style={{display:'flex',alignItems:'center',gap:'6px',textDecoration:'none'}}>
                      <Paperclip size={16} /> Ver Archivo
                    </a>
                  ) : (
                    <div></div>
                  )}
                  
                  <div className="wa-card-actions">
                    <button className="wa-action-icon edit" onClick={() => handleOpenEditNomina(nom)} title="Editar nómina">
                      <Edit3 size={15} />
                    </button>
                    <button className="wa-action-icon delete" onClick={() => handleDeleteNomina(nom.id)} title="Eliminar nómina">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
            </>
          );
        })();
      })()}
    </div>
  );



  return (
    <div className="workapp-container" onClick={() => setActiveMenuId(null)}>
      {renderHeader()}
      <main className="workapp-main">
        {currentView === 'historial' && renderHistorial()}
        {currentView === 'nominas' && renderNominas()}
      </main>
      
      {/* Bottom Nav */}
      <nav className="wa-bottom-nav">
        <button 
          className={`wa-nav-btn ${currentView === 'historial' ? 'active' : ''}`}
          onClick={() => setCurrentView('historial')}
        >
          <History size={20} />
          <span>Historial</span>
        </button>
        <button 
          className={`wa-nav-btn ${currentView === 'nominas' ? 'active' : ''}`}
          onClick={() => setCurrentView('nominas')}
        >
          <Wallet size={20} />
          <span>Nóminas</span>
        </button>
      </nav>

      {/* Modals */}
      {modalType && (
        <div className="wa-modal-overlay" onClick={() => setModalType(null)}>
          <div className="wa-modal-content animate-fade-in" style={{maxHeight: '90vh', overflowY: 'auto'}} onClick={e => e.stopPropagation()}>
            <div className="wa-modal-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h2>
                {modalType === 'cuadrar' && 'Cuadrar Nómina'}
                {modalType === 'edit-nomina' && 'Editar Nómina'}
                {modalType === 'edit-jornada' && 'Editar Jornada'}
                {modalType === 'file' && 'Archivo Adjunto'}
              </h2>
              <button style={{background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)'}} onClick={() => setModalType(null)}>&times;</button>
            </div>
            
            {/* Cuadrar / Editar Nómina */}
            {(modalType === 'cuadrar' || modalType === 'edit-nomina') && (
              <div>
                <p style={{fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '24px'}}>Introduce el dinero exacto cobrado por horas extras y el día de cierre.</p>
                
                <div className="wa-form-group">
                  <label>Importe Extras Nómina (€)</label>
                  <div style={{display: 'flex', alignItems: 'center', border: '1px solid var(--border-input)', borderRadius: 'var(--radius-sm)', padding: '0 16px', background: 'var(--bg-card)'}}>
                    <span style={{color: 'var(--text-muted)', marginRight: '8px', fontSize: '1.2rem'}}>€</span>
                    <input 
                      type="number" 
                      className="wa-form-input" 
                      style={{border: 'none', padding: '12px 0'}} 
                      value={cuadrarForm.importe} 
                      onChange={e => setCuadrarForm({...cuadrarForm, importe: e.target.value})} 
                      placeholder="Ej: 125"
                    />
                  </div>
                </div>

                <div className="wa-form-group">
                  <label>Fecha de Cierre (Día final pagado)</label>
                  <input 
                    type="date" 
                    className="wa-form-input" 
                    value={cuadrarForm.fechaCierre}
                    onChange={e => setCuadrarForm({...cuadrarForm, fechaCierre: e.target.value})}
                  />
                </div>

                <button 
                  onClick={calculateInicio}
                  style={{width: '100%', padding: '16px', borderRadius: 'var(--radius-sm)', border: '2px solid var(--text-main)', background: 'var(--bg-card)', color: '#4338ca', fontWeight: '800', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', marginBottom: '24px'}}
                >
                  <Calendar size={20} /> CALCULAR INICIO
                </button>

                {prediccion && (
                  <div style={{background: 'var(--color-success-light)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-sm)', padding: '16px', textAlign: 'center', marginBottom: '24px'}}>
                    <p style={{color: 'var(--color-success)', fontWeight: '800', fontSize: '0.8rem', letterSpacing: '1px', margin: '0 0 8px 0'}}>RESULTADO PREDICCIÓN</p>
                    <p style={{color: 'var(--text-main)', fontWeight: '800', fontSize: '1.1rem', margin: '0 0 4px 0'}}>Inicio Estimado: <span style={{color: '#4338ca'}}>{prediccion.inicio_estimado}</span></p>
                    <p style={{color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0}}>Suma interna: <strong>{prediccion.suma_interna}€</strong></p>
                  </div>
                )}

                <div className="wa-form-group">
                  <label>Nombre del Mes (Ej: Julio 2026)</label>
                  <input type="text" className="wa-form-input" placeholder="Opcional. Por defecto usa la fecha de cierre." value={cuadrarForm.mes} onChange={e => setCuadrarForm({...cuadrarForm, mes: e.target.value})} />
                </div>

                <div style={{marginTop: '32px', marginBottom: '16px'}}>
                  <p style={{color: '#4338ca', fontWeight: '800', fontSize: '0.8rem', letterSpacing: '1px', margin: '0 0 4px 0'}}>DATOS EXTRA (OPCIONALES)</p>
                  <p style={{color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0}}>Añade estos datos si quieres verlos de un vistazo en la lista.</p>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                  <div className="wa-form-group">
                    <label>Base Imponible</label>
                    <input type="number" step="0.01" className="wa-form-input" value={cuadrarForm.base} onChange={e => setCuadrarForm({...cuadrarForm, base: e.target.value})} />
                  </div>
                  <div className="wa-form-group">
                    <label>Líquido a Cobrar</label>
                    <input type="number" step="0.01" className="wa-form-input" value={cuadrarForm.liquido} onChange={e => setCuadrarForm({...cuadrarForm, liquido: e.target.value})} />
                  </div>
                </div>
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                  <div className="wa-form-group">
                    <label>Retención IRPF</label>
                    <input type="number" step="0.01" className="wa-form-input" value={cuadrarForm.irpf} onChange={e => setCuadrarForm({...cuadrarForm, irpf: e.target.value})} />
                  </div>
                  <div className="wa-form-group">
                    <label>S. Social</label>
                    <input type="number" step="0.01" className="wa-form-input" value={cuadrarForm.ss} onChange={e => setCuadrarForm({...cuadrarForm, ss: e.target.value})} />
                  </div>
                </div>

                <div className="wa-form-group" style={{marginTop: '24px'}}>
                  <label>Adjuntar Nómina (Opcional)</label>
                  <div style={{display: 'flex', alignItems: 'center', border: '1px solid var(--border-input)', borderRadius: 'var(--radius-sm)', padding: '12px', background: 'var(--bg-card)', gap: '12px', position: 'relative', cursor: 'pointer'}}>
                    <Paperclip size={20} color="var(--text-muted)" />
                    <span style={{color: 'var(--text-main)', fontWeight: '700', fontSize: '0.9rem'}}>{nominaAdjuntoFile ? nominaAdjuntoFile.name : (modalData?.adjunto ? "Cambiar archivo adjunto actual" : "Elegir archivo")}</span>
                    <input 
                      type="file" 
                      style={{opacity: 0, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, cursor: 'pointer'}} 
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setNominaAdjuntoFile(e.target.files[0]);
                        }
                      }}
                    />
                  </div>
                </div>

                <button 
                  onClick={handleSaveNomina}
                  disabled={isSaving}
                  style={{width: '100%', padding: '16px', borderRadius: 'var(--radius-sm)', border: 'none', background: 'linear-gradient(135deg, var(--accent-estadisticas), var(--accent-workapp))', color: 'var(--text-on-primary)', fontWeight: '800', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', marginTop: '24px'}}
                >
                  {isSaving ? 'GUARDANDO...' : 'GUARDAR NÓMINA Y ADJUNTO'}
                </button>
              </div>
            )}

            {/* Editar Jornada */}
            {modalType === 'edit-jornada' && (
              <div>
                <div className="wa-form-group">
                  <label>Fecha</label>
                  <input type="date" className="wa-form-input" value={editForm.fecha || ''} onChange={e => setEditForm({...editForm, fecha: e.target.value})} required />
                </div>
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                  <div className="wa-form-group">
                    <label>Hora Inicio</label>
                    <input type="time" className="wa-form-input" value={editForm.hora_inicio || ''} onChange={e => setEditForm({...editForm, hora_inicio: e.target.value})} />
                  </div>
                  <div className="wa-form-group">
                    <label>Hora Fin</label>
                    <input type="time" className="wa-form-input" value={editForm.hora_fin || ''} onChange={e => setEditForm({...editForm, hora_fin: e.target.value})} />
                  </div>
                </div>
                <div className="wa-form-group">
                  <label>Matrícula Vehículo</label>
                  <input type="text" className="wa-form-input" value={editForm.matricula || ''} onChange={e => setEditForm({...editForm, matricula: e.target.value})} />
                </div>
                <div className="wa-form-group">
                  <label>Paradas (separadas por comas)</label>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px'}}>
                    {editParadas.map((p, i) => (
                      <span key={i} className="wa-parada-pill" style={{cursor: 'pointer'}} onClick={() => setEditParadas(prev => prev.filter((_, idx) => idx !== i))}>
                        {p} <X size={12} />
                      </span>
                    ))}
                  </div>
                  <select 
                    className="wa-form-input" 
                    onChange={(e) => {
                      let val = e.target.value;
                      if (val === '_custom_') {
                        const manual = window.prompt("Introduce el nombre de la parada o cliente puntual:");
                        if (manual && manual.trim()) {
                          val = manual.trim();
                        } else {
                          e.target.value = '';
                          return;
                        }
                      }
                      if (val && !editParadas.includes(val)) {
                        setEditParadas(prev => [...prev, val]);
                      }
                      e.target.value = '';
                    }}
                    style={{cursor: 'pointer'}}
                  >
                    <option value="">+ Añadir nueva parada a la ruta...</option>
                    <option value="_custom_" style={{fontWeight: 'bold', color: 'var(--accent-estadisticas)'}}>+ Escribir parada puntual...</option>
                    {['Ir a por garrafas', 'Mantenimiento furgoneta', 'Almacén', ...clientesGlobales.filter(isClienteActivo).map(c => c.name)].filter(o => !editParadas.includes(o)).map((opcion, i) => (
                      <option key={i} value={opcion}>{opcion}</option>
                    ))}
                  </select>
                </div>
                <div className="wa-form-group">
                  <label>Archivo Adjunto (Albaranes/Notas)</label>
                  <div className="wa-form-input" style={{position: 'relative', cursor: 'pointer', padding: '12px', display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card)'}}>
                    <Paperclip size={16} color="var(--text-muted)" />
                    <strong style={{color: 'var(--text-main)', fontWeight: '500'}}>{editAdjuntoFile ? editAdjuntoFile.name : (editForm.adjunto ? "Cambiar archivo adjunto actual" : "Elegir archivo")}</strong>
                    <input 
                      type="file" 
                      style={{opacity: 0, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, cursor: 'pointer'}} 
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setEditAdjuntoFile(e.target.files[0]);
                        }
                      }}
                    />
                  </div>
                </div>
                <div className="wa-modal-actions">
                  <button className="wa-btn-cancel" onClick={() => setModalType(null)}>Cancelar</button>
                  <button className="wa-btn-save" disabled={isSaving} onClick={handleSaveEdit}>
                    {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </div>
            )}

            {modalType === 'file' && (
              <div style={{textAlign: 'center', padding: '20px 0'}}>
                <Paperclip size={48} color="var(--text-faint)" style={{marginBottom: '16px'}} />
                <p style={{color: 'var(--text-muted)', fontSize: '1rem', fontWeight: '500'}}>Aún no hay ningún archivo subido o la conexión con la nube está pendiente.</p>
                <button className="wa-btn-save" style={{marginTop: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px'}}>
                   <Plus size={18} /> Subir Documento
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="wa-modal-overlay" onClick={() => setIsSettingsOpen(false)}>
          <div className="wa-modal-content animate-fade-in" onClick={e => e.stopPropagation()} style={{maxHeight: '90vh', overflowY: 'auto'}}>
            <div className="wa-modal-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h2>Configuración</h2>
              <button style={{background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)'}} onClick={() => setIsSettingsOpen(false)}>&times;</button>
            </div>
            
            <div className="wa-form-group">
              <label>Tarifa Hora Extra (€/h)</label>
              <div style={{display: 'flex', alignItems: 'center', border: '1px solid var(--border-input)', borderRadius: 'var(--radius-sm)', padding: '0 16px'}}>
                <span style={{color: 'var(--text-muted)', marginRight: '8px'}}>€</span>
                <input 
                  type="number" 
                  value={tarifaHora} 
                  onChange={(e) => setTarifaHora(e.target.value)}
                  style={{border: 'none', outline: 'none', width: '100%', fontSize: '1.2rem', color: 'var(--text-main)', padding: '12px 0'}}
                />
              </div>
            </div>

            <button 
              onClick={() => setIsSettingsOpen(false)}
              style={{width: '100%', background: 'linear-gradient(135deg, var(--accent-estadisticas), var(--accent-workapp))', color: 'var(--text-on-primary)', border: 'none', padding: '16px', borderRadius: 'var(--radius-sm)', fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer', marginTop: '32px'}}
            >
              ✓ GUARDAR AJUSTES
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default Workapp;
