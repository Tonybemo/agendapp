import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Droplet, Lock, Bell, Settings, WifiOff, Home, 
  Wind, Thermometer, Calendar, Search, ChevronDown, ChevronUp, ChevronRight, ChevronLeft,
  FlaskConical, Factory, SprayCan, Edit3, Trash2, Clock, Plus, PlusCircle, BookOpen, Bug, Box, Download, BarChart2, CheckCircle2, Zap, Waves, Folder, X, Navigation,
  Smartphone, CalendarDays, List, AlertTriangle, EyeOff, RotateCcw, UserCheck
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, CartesianGrid, ReferenceDot } from 'recharts';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { openMapsForClient } from '../utils/navigation';
import { isClienteActivo } from '../utils/clientUtils';
import './Aquapp.css';

const IconMap = {
  Estandar: FlaskConical,
  Torre: Factory,
  Piscina: Droplet,
  Jacuzzi: Thermometer,
  Tratamiento: Wind,
  Plagas: Bug
};

const ColorMap = {
  Estandar: 'var(--color-info)',
  Torre: '#f97316',
  Piscina: '#3b82f6',
  Jacuzzi: 'var(--color-warning)',
  Tratamiento: '#a855f7',
  Plagas: '#10b981'
};

const Aquapp = ({ initialTab }) => {
  const { isAdmin } = useAuth();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(location.search);
    const tab = initialTab || params.get('tab');
    return tab || 'historial';
  });
  const [currentView, setCurrentView] = useState('historial'); 
  const [selectedClient, setSelectedClient] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [offlinePendingCount, setOfflinePendingCount] = useState(0);

  useEffect(() => {
    const updateOfflineCount = () => {
      try {
        const m = JSON.parse(localStorage.getItem('offline_muestras_queue') || '[]');
        const t = JSON.parse(localStorage.getItem('offline_tratamientos_queue') || '[]');
        const p = JSON.parse(localStorage.getItem('offline_plagas_queue') || '[]');
        setOfflinePendingCount(m.length + t.length + p.length);
      } catch (e) {
        setOfflinePendingCount(0);
      }
    };
    updateOfflineCount();
    window.addEventListener('offline-queue-updated', updateOfflineCount);
    window.addEventListener('offline-sync-finished', updateOfflineCount);
    return () => {
      window.removeEventListener('offline-queue-updated', updateOfflineCount);
      window.removeEventListener('offline-sync-finished', updateOfflineCount);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = initialTab || params.get('tab') || 'historial';
    setActiveTab(tab);
    setCurrentView('historial');
  }, [initialTab, location.search]);
  
  // Supabase states
  const getMonthColor = (month) => {
    const colors = {
      '01': 'var(--color-info)', '02': '#8b5cf6', '03': '#10b981', '04': '#f59e0b',
      '05': 'var(--color-error)', '06': '#3b82f6', '07': '#ec4899', '08': '#14b8a6',
      '09': '#f97316', '10': '#6366f1', '11': '#84cc16', '12': '#06b6d4',
      'Enero': 'var(--color-info)', 'Febrero': '#8b5cf6', 'Marzo': '#10b981', 'Abril': '#f59e0b',
      'Mayo': 'var(--color-error)', 'Junio': '#3b82f6', 'Julio': '#ec4899', 'Agosto': '#14b8a6',
      'Septiembre': '#f97316', 'Octubre': '#6366f1', 'Noviembre': '#84cc16', 'Diciembre': '#06b6d4',
    };
    return colors[month] || '#64748b';
  };

  const getTratamientoStyle = (tipo) => {
    const t = (tipo || '').toLowerCase();
    if (t.includes('hiper')) return { label: 'Hipercloración', color: '#a855f7', bg: '#f3e8ff' };
    if (t.includes('choque')) return { label: 'Choque Térmico', color: '#ec4899', bg: '#fce7f3' };
    if (t.includes('torre') || t.includes('limptorres')) return { label: 'Limp. Torres', color: '#3b82f6', bg: '#eff6ff' };
    if (t.includes('dep') || t.includes('limpdep')) return { label: 'Limp. Depósitos', color: '#10b981', bg: '#d1fae5' };
    return { label: tipo || 'Tratamiento', color: '#6366f1', bg: '#eef2ff' };
  };

  const getTratamientoTheme = (tipo) => {
    const t = (tipo || '').toLowerCase();
    if (t.includes('hiper')) return { 
      label: 'Hipercloración', 
      color: '#9333ea', 
      bgBadge: '#f3e8ff', 
      badgeText: '#6b21a8',
      border: '#e9d5ff', 
      veil: 'linear-gradient(135deg, rgba(243, 232, 255, 0.95), rgba(233, 213, 255, 0.55))',
      icon: Droplet
    };
    if (t.includes('choque')) return { 
      label: 'Choque Térmico', 
      color: '#db2777', 
      bgBadge: '#fce7f3', 
      badgeText: '#9d174d',
      border: '#fbcfe8', 
      veil: 'linear-gradient(135deg, rgba(252, 231, 243, 0.95), rgba(251, 207, 232, 0.55))',
      icon: Thermometer
    };
    if (t.includes('torre') || t.includes('limptorres')) return { 
      label: 'Limpieza de Torres', 
      color: '#0284c7', 
      bgBadge: '#e0f2fe', 
      badgeText: '#0369a1',
      border: '#bae6fd', 
      veil: 'linear-gradient(135deg, rgba(224, 242, 254, 0.95), rgba(186, 230, 253, 0.55))',
      icon: Wind
    };
    if (t.includes('dep') || t.includes('limpdep')) return { 
      label: 'Limpieza de Depósitos', 
      color: '#059669', 
      bgBadge: '#d1fae5', 
      badgeText: '#047857',
      border: '#a7f3d0', 
      veil: 'linear-gradient(135deg, rgba(209, 250, 229, 0.95), rgba(167, 243, 208, 0.55))',
      icon: Waves
    };
    return { 
      label: tipo ? tipo.replace(/_/g, ' ') : 'Tratamiento', 
      color: '#4f46e5', 
      bgBadge: '#e0e7ff', 
      badgeText: '#3730a3',
      border: '#c7d2fe', 
      veil: 'linear-gradient(135deg, rgba(224, 231, 255, 0.95), rgba(199, 210, 254, 0.55))',
      icon: FlaskConical
    };
  };

  const parseTratamientoFotos = (item) => {
    if (!item) return { antes: null, despues: null, cleanNotas: '', companero: null, isCompanero: false };
    let cleanNotas = item.notas || '';
    let antes = item.foto_antes || null;
    let despues = item.foto_despues || null;
    let companero = null;

    if (cleanNotas && cleanNotas.includes('<!-- FOTOS:')) {
      try {
        const match = cleanNotas.match(/<!-- FOTOS:\s*(\{.*?\})\s*-->/);
        if (match) {
          const meta = JSON.parse(match[1]);
          if (meta.antes) antes = meta.antes;
          if (meta.despues) despues = meta.despues;
          cleanNotas = cleanNotas.replace(/<!-- FOTOS:\s*\{.*?\}\s*-->/, '').trim();
        }
      } catch (e) {}
    }

    if (cleanNotas && cleanNotas.includes('<!-- COMPANERO:')) {
      try {
        const compMatch = cleanNotas.match(/<!--\s*COMPANERO:\s*(\{.*?\})\s*-->/);
        if (compMatch) {
          const compMeta = JSON.parse(compMatch[1]);
          if (compMeta?.nombre) companero = String(compMeta.nombre).trim();
          cleanNotas = cleanNotas.replace(/<!--\s*COMPANERO:\s*\{.*?\}\s*-->/, '').trim();
        }
      } catch (e) {}
    }

    const isCompanero = (item?.motivo || '').toLowerCase() === 'companero' || Boolean(companero);
    return { antes, despues, cleanNotas, companero, isCompanero };
  };

  const MONTH_NAMES_FULL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const isTorreTratamiento = (item) => {
    const tipo = (item?.tipo_tratamiento || '').toLowerCase();
    return tipo.includes('torre') || tipo.includes('limptorres');
  };

  const getTratCategoryKey = (tipo) => {
    const t = (tipo || '').toLowerCase();
    if (t.includes('hiper')) return 'hiper';
    if (t.includes('choque')) return 'choque';
    if (t.includes('dep') || t.includes('limpdep')) return 'dep';
    return 'otro';
  };

  const getRenewalGroup = (tipo) => {
    const cat = getTratCategoryKey(tipo);
    if (cat === 'hiper' || cat === 'choque') return 'legionella';
    if (cat === 'dep') return 'deposito';
    return 'otro';
  };

  const getTratClientKey = (item) => {
    if (item?.cliente_id) return String(item.cliente_id);
    return (item?.cliente_nombre || '').trim().toLowerCase();
  };

  const getRecordMonthIndex = (fecha) => {
    if (!fecha) return -1;
    const clean = String(fecha).includes('T') ? String(fecha).split('T')[0] : String(fecha);
    if (clean.includes('/')) {
      const parts = clean.split('/');
      const mIdx = parseInt(parts[1], 10) - 1;
      return mIdx >= 0 && mIdx <= 11 ? mIdx : -1;
    }
    if (clean.includes('-')) {
      const parts = clean.split('-');
      const mIdx = parseInt(parts[1], 10) - 1;
      return mIdx >= 0 && mIdx <= 11 ? mIdx : -1;
    }
    return -1;
  };

  const getRecordDayNum = (fecha) => {
    if (!fecha) return 0;
    const clean = String(fecha).includes('T') ? String(fecha).split('T')[0] : String(fecha);
    if (clean.includes('/')) {
      return parseInt(clean.split('/')[0], 10) || 0;
    }
    if (clean.includes('-')) {
      return parseInt(clean.split('-')[2], 10) || 0;
    }
    return 0;
  };

  const getRecordTimestamp = (fecha) => {
    if (!fecha) return 0;
    const clean = String(fecha).includes('T') ? String(fecha).split('T')[0] : String(fecha);
    let d = 1, m = 1, y = 0;
    if (clean.includes('/')) {
      const parts = clean.split('/');
      d = parseInt(parts[0], 10) || 1;
      m = parseInt(parts[1], 10) || 1;
      y = parseInt(parts[2], 10) || 0;
    } else if (clean.includes('-')) {
      const parts = clean.split('-');
      y = parseInt(parts[0], 10) || 0;
      m = parseInt(parts[1], 10) || 1;
      d = parseInt(parts[2], 10) || 1;
    }
    if (!y) return 0;
    return new Date(y, m - 1, d).getTime() || 0;
  };

  const getRecordYear = (fecha) => {
    if (!fecha) return 'Desconocido';
    if (fecha.includes('/')) {
      return fecha.split('/')[2] || 'Desconocido';
    }
    if (fecha.includes('-')) {
      return fecha.split('-')[0] || 'Desconocido';
    }
    return 'Desconocido';
  };

  const getRecordMonth = (fecha) => {
    if (!fecha) return 'Desconocido';
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    if (fecha.includes('/')) {
      const parts = fecha.split('/');
      const mIdx = parseInt(parts[1], 10) - 1;
      return monthNames[mIdx] || 'Desconocido';
    }
    if (fecha.includes('-')) {
      const parts = fecha.split('-');
      const mIdx = parseInt(parts[1], 10) - 1;
      return monthNames[mIdx] || 'Desconocido';
    }
    return 'Desconocido';
  };

  const getMonthAbbr = (monthName) => {
    const map = {
      'Enero': 'Ene', 'Febrero': 'Feb', 'Marzo': 'Mar', 'Abril': 'Abr',
      'Mayo': 'May', 'Junio': 'Jun', 'Julio': 'Jul', 'Agosto': 'Ago',
      'Septiembre': 'Sep', 'Octubre': 'Oct', 'Noviembre': 'Nov', 'Diciembre': 'Dic'
    };
    return map[monthName] || (monthName ? monthName.substring(0, 3) : '');
  };

  const getMotivoStyle = (motivo, companero = null) => {
    const m = (motivo || '').toLowerCase();
    if (m === 'companero' || companero) {
      return {
        label: companero ? `Compañero: ${companero}` : 'Hecho por compañero',
        color: '#0369a1',
        bg: '#e0f2fe',
        isHigh: false,
        isCompanero: true
      };
    }
    if (m.includes('prev')) return { label: 'Prevención', color: '#15803d', bg: '#dcfce7', isHigh: false };
    if (m.includes('recuento') || m.includes('alto')) return { label: 'Recuento Alto ⚠️', color: '#b91c1c', bg: '#fee2e2', isHigh: true };
    return { label: motivo || 'Motivo', color: 'var(--text-secondary)', bg: '#f1f5f9', isHigh: false };
  };

  const formatDisplayDate = (fecha) => {
    if (!fecha) return '-';
    let clean = fecha.includes('T') ? fecha.split('T')[0] : fecha;
    if (clean.includes('-')) {
      const [y, m, d] = clean.split('-');
      return `${d}/${m}/${y}`;
    }
    return clean;
  };

  const getAvatarColor = (name) => {
    const hash = Array.from(name || 'X').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const colors = ['#f87171', '#fb923c', '#fbbf24', '#a3e635', '#4ade80', '#34d399', '#2dd4bf', '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#c084fc', '#e879f9', '#f472b6', '#fb7185'];
    return colors[hash % colors.length];
  };

  const [clientes, setClientes] = useState([]);
  const [clientData, setClientData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clientStatusFilter, setClientStatusFilter] = useState('activos'); // 'activos', 'inactivos', 'todos'

  // Historial scroll indicator & alphabet navigation state
  const [currentScrollLetter, setCurrentScrollLetter] = useState('A');
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef(null);

  const countActivos = useMemo(() => clientes.filter(isClienteActivo).length, [clientes]);
  const countInactivos = useMemo(() => clientes.length - countActivos, [clientes, countActivos]);

  const filteredClients = useMemo(() => {
    let list = clientes;
    if (clientStatusFilter === 'activos') {
      list = list.filter(c => isClienteActivo(c));
    } else if (clientStatusFilter === 'inactivos') {
      list = list.filter(c => !isClienteActivo(c));
    }
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(c => (c.name || '').toLowerCase().includes(q));
  }, [clientes, searchQuery, clientStatusFilter]);

  const groupedClients = useMemo(() => {
    const groups = {};
    filteredClients.forEach(client => {
      const raw = (client.name || '').trim();
      const cleanChar = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0]?.toUpperCase() || '#';
      const letter = /[A-Z]/.test(cleanChar) ? cleanChar : '#';
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(client);
    });
    return Object.keys(groups).sort((a, b) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b);
    }).map(letter => ({
      letter,
      clients: groups[letter]
    }));
  }, [filteredClients]);

  const availableLetters = useMemo(() => {
    return groupedClients.map(g => g.letter);
  }, [groupedClients]);

  const scrollToLetter = (letter) => {
    const el = document.getElementById(`letter-sec-${letter}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentScrollLetter(letter);
      setIsScrolling(true);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 1200);
    }
  };

  useEffect(() => {
    if (currentView !== 'historial' || activeTab !== 'historial') return;

    const updateActiveLetter = () => {
      const sections = document.querySelectorAll('.aq-letter-section');
      if (sections.length === 0) return;

      const triggerY = 170;
      let foundLetter = null;

      sections.forEach(sec => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= triggerY) {
          foundLetter = sec.getAttribute('data-letter');
        }
      });

      if (!foundLetter && sections.length > 0) {
        foundLetter = sections[0].getAttribute('data-letter');
      }

      if (foundLetter) {
        setCurrentScrollLetter(foundLetter);
      }

      setIsScrolling(true);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 900);
    };

    const mainContainer = document.querySelector('.main-content');
    window.addEventListener('scroll', updateActiveLetter, { passive: true });
    if (mainContainer) {
      mainContainer.addEventListener('scroll', updateActiveLetter, { passive: true });
    }

    return () => {
      window.removeEventListener('scroll', updateActiveLetter);
      if (mainContainer) {
        mainContainer.removeEventListener('scroll', updateActiveLetter);
      }
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [currentView, activeTab, clientes, searchQuery]);

  // Detail navigation state (pill-based)
  const [detailStep, setDetailStep] = useState('categories'); // 'categories' | 'years' | 'months' | 'records'
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [zoomedImage, setZoomedImage] = useState(null); // { url, title }

  // Accordion state
  const [expandedCategories, setExpandedCategories] = useState({});
  const [recentTratamientos, setRecentTratamientos] = useState([]);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  // Tratamiento List view state
  const [selectedTratamientoType, setSelectedTratamientoType] = useState(null);
  const [tratamientosList, setTratamientosList] = useState([]);
  const [tratamientosSearch, setTratamientosSearch] = useState('');
  const [expandedYears, setExpandedYears] = useState({});
  const [expandedMonths, setExpandedMonths] = useState({});

  // Nuevo tab Tratamientos
  const [selectedFiltroTrat, setSelectedFiltroTrat] = useState(null); // null = todos
  const [selectedTratYear, setSelectedTratYear] = useState(() => new Date().getFullYear().toString());
  const [selectedTratMonth, setSelectedTratMonth] = useState(() => {
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return monthNames[new Date().getMonth()];
  });
  const [tratamientosRaw, setTratamientosRaw] = useState([]);
  const [tratamientosTabSearch, setTratamientosTabSearch] = useState('');
  const [loadingTratTab, setLoadingTratTab] = useState(false);

  // Sub-pestaña Calendario Anual en Tratamientos
  const [tratamientosSubTab, setTratamientosSubTab] = useState('historial'); // 'historial' | 'calendario'
  const [calTratYear, setCalTratYear] = useState(() => new Date().getFullYear());
  const [calTratFiltro, setCalTratFiltro] = useState(null); // null | 'hiper' | 'choque' | 'dep'
  const [calTratSearch, setCalTratSearch] = useState('');
  const [showPrevYearPending, setShowPrevYearPending] = useState(() => {
    try {
      return localStorage.getItem('agendapp_trat_cal_show_pending') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [dismissedRenewals, setDismissedRenewals] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('agendapp_trat_dismissed_renewals') || '{}');
    } catch (e) {
      return {};
    }
  });
  const [selectedCalTratModal, setSelectedCalTratModal] = useState(null); // { item, isPendingRenewal, isOverdue, targetYear }
  const [showCompaneroForm, setShowCompaneroForm] = useState(false);
  const [companeroForm, setCompaneroForm] = useState({ nombre: '', fecha: '', tipo: 'choque_termico', notas: '' });
  const [savingCompanero, setSavingCompanero] = useState(false);

  const closeCalTratModal = () => {
    setSelectedCalTratModal(null);
    setShowCompaneroForm(false);
  };

  const openCompaneroForm = (item, targetYear, isEdit = false) => {
    const { companero, cleanNotas } = parseTratamientoFotos(item);
    const cat = getTratCategoryKey(item?.tipo_tratamiento);
    const normalizedTipo = cat === 'hiper' ? 'hipercloracion' : cat === 'dep' ? 'limpieza_deposito' : 'choque_termico';

    let defaultDate = new Date().toISOString().split('T')[0];
    if (isEdit && item?.fecha) {
      const clean = String(item.fecha).includes('T') ? String(item.fecha).split('T')[0] : String(item.fecha);
      if (clean.includes('/')) {
        const [d, m, y] = clean.split('/');
        defaultDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
        defaultDate = clean;
      }
    } else if (targetYear !== new Date().getFullYear()) {
      const prevM = getRecordMonthIndex(item?.fecha);
      const mNum = prevM >= 0 ? prevM + 1 : new Date().getMonth() + 1;
      defaultDate = `${targetYear}-${String(mNum).padStart(2, '0')}-15`;
    }

    setCompaneroForm({
      nombre: isEdit ? (companero || '') : '',
      fecha: defaultDate,
      tipo: normalizedTipo,
      notas: isEdit ? (cleanNotas || '') : ''
    });
    setShowCompaneroForm(true);
  };

  const handleSaveCompaneroTratamiento = async () => {
    if (!selectedCalTratModal?.item) return;
    const nombre = companeroForm.nombre.trim();
    if (!nombre) {
      window.__toast?.error('Indica el nombre del compañero');
      return;
    }

    const { item, isPendingRenewal } = selectedCalTratModal;
    setSavingCompanero(true);
    try {
      const meta = JSON.stringify({ nombre });
      const cleanTxt = companeroForm.notas.trim();
      const finalNotas = cleanTxt
        ? `${cleanTxt}\n<!-- COMPANERO: ${meta} -->`
        : `<!-- COMPANERO: ${meta} -->`;

      const payload = {
        cliente_id: item.cliente_id || null,
        cliente_nombre: item.cliente_nombre || '',
        tipo_tratamiento: companeroForm.tipo || 'choque_termico',
        motivo: 'companero',
        fecha: companeroForm.fecha || new Date().toISOString().split('T')[0],
        hora: '',
        notas: finalNotas,
        recordatorio: false,
        recordatorio_dias: 15
      };

      let error = null;
      if (!isPendingRenewal && item.id) {
        const res = await supabase.from('aquapp_tratamientos').update(payload).eq('id', item.id);
        error = res.error;
      } else {
        const res = await supabase.from('aquapp_tratamientos').insert([payload]).select();
        error = res.error;
      }

      if (error) {
        window.__toast?.error('Error al guardar constancia: ' + error.message);
      } else {
        await handleCargarTratamientos();
        closeCalTratModal();
        window.__toast?.success(`Constancia guardada (Compañero: ${nombre})`);
      }
    } catch (e) {
      window.__toast?.error('Error de conexión al guardar');
    } finally {
      setSavingCompanero(false);
    }
  };

  const handleToggleShowPrevPending = (val) => {
    setShowPrevYearPending(val);
    try {
      localStorage.setItem('agendapp_trat_cal_show_pending', String(val));
    } catch (e) {}
  };

  const handleDismissRenewal = (prevItem, targetYear) => {
    const key = `${targetYear}::${prevItem.id}`;
    const updated = {
      ...dismissedRenewals,
      [key]: {
        clientName: prevItem.cliente_nombre || '',
        monthIdx: getRecordMonthIndex(prevItem.fecha),
        tipo: prevItem.tipo_tratamiento || '',
        dismissedAt: new Date().toISOString()
      }
    };
    setDismissedRenewals(updated);
    try {
      localStorage.setItem('agendapp_trat_dismissed_renewals', JSON.stringify(updated));
    } catch (e) {}
    setSelectedCalTratModal(null);
    window.__toast?.success(`Omitido para ${targetYear} (no modifica tu historial)`);
  };

  const handleRestoreDismissedForYear = (targetYear) => {
    const prefix = `${targetYear}::`;
    const updated = {};
    Object.keys(dismissedRenewals).forEach(k => {
      if (!k.startsWith(prefix)) {
        updated[k] = dismissedRenewals[k];
      }
    });
    setDismissedRenewals(updated);
    try {
      localStorage.setItem('agendapp_trat_dismissed_renewals', JSON.stringify(updated));
    } catch (e) {}
    window.__toast?.success(`Omitidos de ${targetYear} restaurados`);
  };

  const TRAT_FILTROS = useMemo(() => [
    { id: 'todos', label: 'Todos', filterVal: null, icon: BookOpen, color: '#4f46e5' },
    { id: 'hiper', label: 'Hipercloración', filterVal: 'hiper', icon: Droplet, color: '#9333ea' },
    { id: 'choque', label: 'Choque Térmico', filterVal: 'choque', icon: Thermometer, color: '#db2777' },
    { id: 'torre', label: 'Limp. Torres', filterVal: 'torre', icon: Wind, color: '#0284c7' },
    { id: 'dep', label: 'Limp. Depósitos', filterVal: 'dep', icon: Waves, color: '#059669' },
  ], []);

  const tratYearsData = useMemo(() => {
    const yearCountMap = {};
    tratamientosRaw.forEach(t => {
      const y = getRecordYear(t.fecha);
      if (y !== 'Desconocido') {
        yearCountMap[y] = (yearCountMap[y] || 0) + 1;
      }
    });
    const currentYear = new Date().getFullYear().toString();
    if (yearCountMap[currentYear] === undefined) {
      yearCountMap[currentYear] = 0;
    }
    const sortedYears = Object.keys(yearCountMap).sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
    return [
      { year: 'todos', label: 'Todos los años', count: tratamientosRaw.length },
      ...sortedYears.map(y => ({ year: y, label: y, count: yearCountMap[y] }))
    ];
  }, [tratamientosRaw]);

  const tratMonthsData = useMemo(() => {
    let base = tratamientosRaw;
    if (selectedFiltroTrat) {
      const f = selectedFiltroTrat.toLowerCase();
      base = base.filter(t => (t.tipo_tratamiento || '').toLowerCase().includes(f));
    }
    if (selectedTratYear !== 'todos') {
      base = base.filter(t => getRecordYear(t.fecha) === selectedTratYear);
    }

    const monthOrder = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const currentYear = new Date().getFullYear().toString();
    const currentMonth = monthOrder[new Date().getMonth()];

    const monthCounts = {};
    base.forEach(t => {
      const m = getRecordMonth(t.fecha);
      if (m !== 'Desconocido') {
        monthCounts[m] = (monthCounts[m] || 0) + 1;
      }
    });

    const activeMonths = monthOrder
      .filter(m => (monthCounts[m] > 0) || (selectedTratYear === currentYear && m === currentMonth))
      .map(m => ({
        month: m,
        label: m,
        abbr: getMonthAbbr(m),
        color: getMonthColor(m),
        count: monthCounts[m] || 0
      }));

    if (activeMonths.length === 0) return [];

    return [
      { month: 'todos', label: 'Todos los meses', abbr: 'Todos', color: '#6366f1', count: base.length },
      ...activeMonths
    ];
  }, [tratamientosRaw, selectedFiltroTrat, selectedTratYear]);

  const tratTypeCounts = useMemo(() => {
    const counts = {
      todos: tratamientosRaw.length,
      hiper: 0,
      choque: 0,
      torre: 0,
      dep: 0
    };
    tratamientosRaw.forEach(t => {
      const tipo = (t.tipo_tratamiento || '').toLowerCase();
      if (tipo.includes('hiper')) counts.hiper++;
      else if (tipo.includes('choque')) counts.choque++;
      else if (tipo.includes('torre') || tipo.includes('limptorres')) counts.torre++;
      else if (tipo.includes('dep') || tipo.includes('limpdep')) counts.dep++;
    });
    return counts;
  }, [tratamientosRaw]);

  const filteredTratamientos = useMemo(() => {
    let list = [...tratamientosRaw];

    if (selectedFiltroTrat) {
      const f = selectedFiltroTrat.toLowerCase();
      list = list.filter(t => (t.tipo_tratamiento || '').toLowerCase().includes(f));
    }

    if (selectedTratYear !== 'todos') {
      list = list.filter(t => getRecordYear(t.fecha) === selectedTratYear);
    }

    if (selectedTratMonth !== 'todos') {
      list = list.filter(t => getRecordMonth(t.fecha) === selectedTratMonth);
    }

    if (tratamientosTabSearch.trim()) {
      const q = tratamientosTabSearch.toLowerCase();
      list = list.filter(t => 
        (t.cliente_nombre || '').toLowerCase().includes(q) ||
        (t.tipo_tratamiento || '').toLowerCase().includes(q) ||
        (t.motivo || '').toLowerCase().includes(q) ||
        (t.notas || '').toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      const diff = getRecordTimestamp(b.fecha) - getRecordTimestamp(a.fecha);
      if (diff !== 0) return diff;
      return (b.hora || '').localeCompare(a.hora || '');
    });

    return list;
  }, [tratamientosRaw, selectedFiltroTrat, selectedTratYear, selectedTratMonth, tratamientosTabSearch]);

  const inactiveClientKeys = useMemo(() => {
    const set = new Set();
    clientes.forEach(c => {
      if (!isClienteActivo(c)) {
        if (c.id) set.add(String(c.id));
        if (c.name) set.add(c.name.trim().toLowerCase());
      }
    });
    return set;
  }, [clientes]);

  const tratamientosNoTorres = useMemo(() => {
    return tratamientosRaw.filter(t => !isTorreTratamiento(t));
  }, [tratamientosRaw]);

  const knownCompaneros = useMemo(() => {
    const set = new Set();
    tratamientosRaw.forEach(t => {
      const { companero } = parseTratamientoFotos(t);
      if (companero) set.add(companero);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [tratamientosRaw]);

  const calAvailableYears = useMemo(() => {
    const yearsSet = new Set([new Date().getFullYear()]);
    tratamientosNoTorres.forEach(t => {
      const y = parseInt(getRecordYear(t.fecha), 10);
      if (!isNaN(y) && y > 2000) yearsSet.add(y);
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [tratamientosNoTorres]);

  const calLegendCounts = useMemo(() => {
    const counts = { todos: 0, hiper: 0, choque: 0, dep: 0 };
    const yearStr = String(calTratYear);
    tratamientosNoTorres.forEach(t => {
      if (getRecordYear(t.fecha) !== yearStr) return;
      counts.todos++;
      const cat = getTratCategoryKey(t.tipo_tratamiento);
      if (cat === 'hiper') counts.hiper++;
      else if (cat === 'choque') counts.choque++;
      else if (cat === 'dep') counts.dep++;
    });
    return counts;
  }, [tratamientosNoTorres, calTratYear]);

  const computePendingRenewalsForYear = (targetYear) => {
    const prevYearStr = String(targetYear - 1);
    const targetYearStr = String(targetYear);
    const byMonth = Array.from({ length: 12 }, () => []);

    const doneKeysInTargetYear = new Set();
    tratamientosNoTorres.forEach(t => {
      if (getRecordYear(t.fecha) === targetYearStr) {
        const cKey = getTratClientKey(t);
        const group = getRenewalGroup(t.tipo_tratamiento);
        if (cKey) {
          doneKeysInTargetYear.add(`${cKey}::${group}`);
        }
      }
    });

    const dedupMap = new Map();
    tratamientosNoTorres.forEach(t => {
      if (getRecordYear(t.fecha) !== prevYearStr) return;
      const mIdx = getRecordMonthIndex(t.fecha);
      if (mIdx < 0 || mIdx > 11) return;

      const cKey = getTratClientKey(t);
      const nameKey = (t.cliente_nombre || '').trim().toLowerCase();
      if (inactiveClientKeys.has(cKey) || (nameKey && inactiveClientKeys.has(nameKey))) return;

      const group = getRenewalGroup(t.tipo_tratamiento);
      if (doneKeysInTargetYear.has(`${cKey}::${group}`)) return;

      // Deduplicar a nivel anual por (cliente, grupo), conservando el último del año anterior
      const dedupKey = `${cKey}::${group}`;
      const existing = dedupMap.get(dedupKey);
      const tScore = mIdx * 100 + getRecordDayNum(t.fecha);
      const existingScore = existing ? getRecordMonthIndex(existing.fecha) * 100 + getRecordDayNum(existing.fecha) : -1;
      if (!existing || tScore > existingScore) {
        dedupMap.set(dedupKey, t);
      }
    });

    dedupMap.forEach(item => {
      const dismissKey = `${targetYear}::${item.id}`;
      if (dismissedRenewals[dismissKey]) return;
      const mIdx = getRecordMonthIndex(item.fecha);
      if (mIdx >= 0 && mIdx <= 11) {
        byMonth[mIdx].push(item);
      }
    });

    return byMonth;
  };

  const calMonthsGridData = useMemo(() => {
    const yearStr = String(calTratYear);
    const q = calTratSearch.trim().toLowerCase();
    const pendingByMonth = computePendingRenewalsForYear(calTratYear);

    const matchesFilterAndSearch = (t) => {
      if (calTratFiltro) {
        if (getTratCategoryKey(t.tipo_tratamiento) !== calTratFiltro) return false;
      }
      if (q) {
        const match =
          (t.cliente_nombre || '').toLowerCase().includes(q) ||
          (t.tipo_tratamiento || '').toLowerCase().includes(q) ||
          (t.motivo || '').toLowerCase().includes(q) ||
          (t.notas || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    };

    return MONTH_NAMES_FULL.map((monthName, idx) => {
      const done = tratamientosNoTorres
        .filter(t => getRecordYear(t.fecha) === yearStr && getRecordMonthIndex(t.fecha) === idx)
        .filter(matchesFilterAndSearch)
        .sort((a, b) => {
          const dayDiff = getRecordDayNum(b.fecha) - getRecordDayNum(a.fecha);
          if (dayDiff !== 0) return dayDiff;
          return (a.cliente_nombre || '').localeCompare(b.cliente_nombre || '');
        });

      const pending = (pendingByMonth[idx] || [])
        .filter(matchesFilterAndSearch)
        .sort((a, b) => (a.cliente_nombre || '').localeCompare(b.cliente_nombre || ''));

      return {
        monthIdx: idx,
        monthName,
        abbr: getMonthAbbr(monthName),
        color: getMonthColor(monthName),
        done,
        pending
      };
    });
  }, [tratamientosNoTorres, calTratYear, calTratFiltro, calTratSearch, inactiveClientKeys, dismissedRenewals]);

  const currentMonthBannerData = useMemo(() => {
    const now = new Date();
    const nowYear = now.getFullYear();
    const nowMonthIdx = now.getMonth();
    const nowYearStr = String(nowYear);

    const doneThisMonth = tratamientosNoTorres
      .filter(t => getRecordYear(t.fecha) === nowYearStr && getRecordMonthIndex(t.fecha) === nowMonthIdx)
      .sort((a, b) => getRecordDayNum(b.fecha) - getRecordDayNum(a.fecha));

    const pendingByMonthNow = computePendingRenewalsForYear(nowYear);
    const pendingThisMonth = (pendingByMonthNow[nowMonthIdx] || [])
      .sort((a, b) => (a.cliente_nombre || '').localeCompare(b.cliente_nombre || ''));

    const overdueThisYear = [];
    for (let m = 0; m < nowMonthIdx; m++) {
      (pendingByMonthNow[m] || []).forEach(item => overdueThisYear.push(item));
    }
    overdueThisYear.sort((a, b) => {
      const monthDiff = getRecordMonthIndex(a.fecha) - getRecordMonthIndex(b.fecha);
      if (monthDiff !== 0) return monthDiff;
      return (a.cliente_nombre || '').localeCompare(b.cliente_nombre || '');
    });

    const prevYearTotalInMonth = tratamientosNoTorres.filter(
      t => getRecordYear(t.fecha) === String(nowYear - 1) && getRecordMonthIndex(t.fecha) === nowMonthIdx
    ).length;

    const prevYearTotalAll = tratamientosNoTorres.filter(
      t => getRecordYear(t.fecha) === String(nowYear - 1)
    ).length;

    const calPrefix = `${calTratYear}::`;
    const dismissedCountForCalYear = Object.keys(dismissedRenewals).filter(k => k.startsWith(calPrefix)).length;

    return {
      nowYear,
      nowMonthIdx,
      monthName: MONTH_NAMES_FULL[nowMonthIdx],
      doneThisMonth,
      pendingThisMonth,
      overdueThisYear,
      totalAlertCount: overdueThisYear.length + pendingThisMonth.length,
      prevYearTotalInMonth,
      prevYearTotalAll,
      dismissedCountForCalYear
    };
  }, [tratamientosNoTorres, inactiveClientKeys, dismissedRenewals, calTratYear]);

  // Nuevo tab Torres
  const [torresClients, setTorresClients] = useState([]);
  const [selectedTorreClient, setSelectedTorreClient] = useState(null);
  const [selectedTorreYear, setSelectedTorreYear] = useState(new Date().getFullYear().toString());
  const [torresData, setTorresData] = useState(Array(12).fill(null));
  const [torresCleanings, setTorresCleanings] = useState(Array(12).fill(null));
  const [torresAllCleanings, setTorresAllCleanings] = useState([]);
  const [loadingTorres, setLoadingTorres] = useState(false);
  const [selectedTorreMonth, setSelectedTorreMonth] = useState(new Date().getMonth());
  const [selectedTorreParam, setSelectedTorreParam] = useState('turbidez');

  const toggleCategory = (id) => {
    setExpandedCategories(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleYear = (id) => setExpandedYears(prev => ({ ...prev, [id]: !prev[id] }));
  const toggleMonth = (id) => setExpandedMonths(prev => ({ ...prev, [id]: !prev[id] }));

  useEffect(() => {
    fetchClientes();
    if (activeTab === 'tratamientos') {
      handleCargarTratamientos();
    }
    if (activeTab === 'torres') {
      fetchTorresClients();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'torres' && selectedTorreClient && selectedTorreYear) {
      handleCargarTorres(selectedTorreClient, selectedTorreYear);
    }
  }, [selectedTorreClient, selectedTorreYear]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchClientes();
      if (activeTab === 'tratamientos') {
        handleCargarTratamientos();
      }
      if (activeTab === 'torres') {
        fetchTorresClients();
        if (selectedTorreClient && selectedTorreYear) {
           handleCargarTorres(selectedTorreClient, selectedTorreYear);
        }
      }
      if (currentView === 'client_detail' && selectedClient) {
        fetchClientDetails(selectedClient);
      }
    };
    window.addEventListener('aquapp-refresh-data', handleRefresh);
    window.addEventListener('offline-queue-updated', handleRefresh);
    return () => {
      window.removeEventListener('aquapp-refresh-data', handleRefresh);
      window.removeEventListener('offline-queue-updated', handleRefresh);
    };
  }, [activeTab, currentView, selectedClient, selectedTorreClient, selectedTorreYear]);

  const fetchDashboardData = async () => {
    setLoadingDashboard(true);
    const { data } = await supabase
      .from('aquapp_tratamientos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);
    if (data) setRecentTratamientos(data);
    setLoadingDashboard(false);
  };

  const fetchClientes = async () => {
    let data = null;
    try {
      const res = await supabase.from('clientes').select('*').order('name');
      data = res.data;
    } catch (e) {
      console.warn("fetchClientes error de red / offline:", e);
    }
    
    const fetchAll = async (table) => {
      let allData = [];
      let start = 0;
      const limit = 1000;
      try {
        while (true) {
          const { data: chunk } = await supabase.from(table).select('cliente_id, fecha').order('fecha', { ascending: false }).range(start, start + limit - 1);
          if (!chunk || chunk.length === 0) break;
          allData = allData.concat(chunk);
          if (chunk.length < limit) break;
          start += limit;
        }
      } catch (e) {}
      return allData;
    };

    if (data && data.length > 0) {
      const muestras = await fetchAll('aquapp_muestras');
      const tratamientos = await fetchAll('aquapp_tratamientos');
      
      const latestDates = {};
      const parseFecha = (fecha) => {
        if (!fecha) return null;
        let d = fecha;
        if (d.includes('T')) d = d.split('T')[0];
        if (d.includes('-')) {
          const parts = d.split('-');
          return { raw: new Date(parts[0], parts[1]-1, parts[2]), display: `${parts[2]}/${parts[1]}/${parts[0].slice(-2)}` };
        }
        if (d.includes('/')) {
          const parts = d.split('/');
          return { raw: new Date(parts[2], parts[1]-1, parts[0]), display: d };
        }
        return null;
      };

      const processRecords = (records) => {
        if (!records) return;
        records.forEach(r => {
          if (!r.cliente_id || !r.fecha) return;
          const parsed = parseFecha(r.fecha);
          if (!parsed) return;
          if (!latestDates[r.cliente_id] || parsed.raw > latestDates[r.cliente_id].raw) {
            latestDates[r.cliente_id] = parsed;
          }
        });
      };

      processRecords(muestras);
      processRecords(tratamientos);

      const enhancedData = data.map(c => ({
        ...c,
        ultima_muestra: latestDates[c.id] ? latestDates[c.id].display : 'Sin datos'
      }));
      setClientes(enhancedData);
      try {
        localStorage.setItem('offline_cache_clientes_full', JSON.stringify(enhancedData));
        localStorage.setItem('offline_cache_clientes', JSON.stringify(data.map(c => ({ id: c.id, name: c.name, contact: c.contact }))));
      } catch (e) {}
    } else {
      // Fallback si no hay cobertura
      try {
        const cachedFull = localStorage.getItem('offline_cache_clientes_full');
        if (cachedFull) {
          setClientes(JSON.parse(cachedFull));
        } else {
          const cachedSimple = localStorage.getItem('offline_cache_clientes');
          if (cachedSimple) setClientes(JSON.parse(cachedSimple));
        }
      } catch (e) {}
    }
  };

  const fetchTorresClients = async () => {
    const { data } = await supabase
      .from('aquapp_muestras')
      .select('cliente_id, cliente_nombre')
      .ilike('tipo_muestra', 'Torre');
    
    if (data) {
      const uniqueClients = [];
      const map = new Map();
      for (const item of data) {
        if (item.cliente_id && !map.has(item.cliente_id)) {
          map.set(item.cliente_id, true);
          uniqueClients.push({ id: item.cliente_id, name: item.cliente_nombre });
        }
      }
      setTorresClients(uniqueClients);
      if (uniqueClients.length > 0 && !selectedTorreClient) {
        setSelectedTorreClient(uniqueClients[0].id);
      }
    }
  };

  const handleCargarTorres = async (clientId, year) => {
    if (!clientId) return;
    setLoadingTorres(true);
    
    const [muestrasRes, tratRes] = await Promise.all([
      supabase
        .from('aquapp_muestras')
        .select('*')
        .eq('cliente_id', clientId)
        .ilike('tipo_muestra', 'Torre')
        .ilike('fecha', `%${year}%`),
      supabase
        .from('aquapp_tratamientos')
        .select('*')
        .eq('cliente_id', clientId)
        .ilike('fecha', `%${year}%`)
    ]);

    const data = muestrasRes.data || [];
    const trats = tratRes.data || [];

    const monthsData = Array(12).fill(null);
    const cleaningsData = Array(12).fill(null);
    const allCleaningsList = [];

    const getMonthIdx = (fechaStr) => {
      if (!fechaStr) return -1;
      let d = fechaStr;
      if (d.includes('T')) d = d.split('T')[0];
      if (d.includes('/')) {
        const parts = d.split('/');
        return parseInt(parts[1], 10) - 1;
      } else if (d.includes('-')) {
        const parts = d.split('-');
        return parseInt(parts[1], 10) - 1;
      }
      return -1;
    };

    const parseCleaningDate = (f) => {
      if (!f) return 0;
      let s = f;
      if (s.includes('T')) s = s.split('T')[0];
      if (s.includes('/')) {
        const [d, m, y] = s.split('/');
        const fullYear = y && y.length === 2 ? ('20' + y) : y;
        return new Date(parseInt(fullYear, 10), parseInt(m, 10) - 1, parseInt(d, 10)).getTime();
      }
      if (s.includes('-')) {
        const [y, m, d] = s.split('-');
        return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10)).getTime();
      }
      return 0;
    };

    // 1. Procesar primero los tratamientos oficiales registrados en aquapp_tratamientos
    trats.forEach(t => {
      const tTipo = (t.tipo_tratamiento || '').toLowerCase();
      const tNotas = (t.notas || '').toLowerCase();
      const isTorreLimpieza = tTipo.includes('torre') || tTipo === 'limptorres' || tTipo === 'limpieza_torre' || tNotas.includes('torre');
      if (isTorreLimpieza) {
        const mIdx = getMonthIdx(t.fecha);
        // Quitar el bloque oculto de fotos (<!-- FOTOS: {...} -->) para que no aparezca el enlace en las notas
        const notasLimpias = (t.notas && t.notas !== 'null')
          ? t.notas.replace(/<!--\s*FOTOS:[\s\S]*?-->/g, '').trim()
          : '';
        const cObj = {
          source: 'tratamiento',
          text: notasLimpias !== '' ? notasLimpias : (t.tipo_tratamiento || 'Limpieza de Torre'),
          fecha: t.fecha,
          motivo: t.motivo || 'prevencion',
          tratamiento: t,
          monthIdx: mIdx
        };
        allCleaningsList.push(cObj);
        if (mIdx >= 0 && mIdx < 12) {
          cleaningsData[mIdx] = cObj;
        }
      }
    });

    // 2. Procesar las muestras mensuales de aquapp_muestras
    data.forEach(item => {
      const mIdx = getMonthIdx(item.fecha);
      if (mIdx >= 0 && mIdx < 12) {
        monthsData[mIdx] = item;
        
        const sampleLimpieza = item.limpieza && String(item.limpieza).trim() !== '' && String(item.limpieza).trim() !== '-' && String(item.limpieza).trim() !== 'null' ? String(item.limpieza).trim() : null;
        
        if (sampleLimpieza) {
          // Comprobar si ya existe un tratamiento oficial registrado para este mismo mes
          const tratInSameMonth = allCleaningsList.find(c => c.monthIdx === mIdx);
          
          if (!tratInSameMonth) {
            // No hay tratamiento oficial en tratamientos; usamos la anotación de la muestra como registro
            const cObj = {
              source: 'muestra',
              text: sampleLimpieza,
              fecha: item.fecha,
              motivo: 'prevencion',
              monthIdx: mIdx
            };
            cleaningsData[mIdx] = cObj;
            allCleaningsList.push(cObj);
          } else {
            // Ya existe un tratamiento oficial para este mes; la anotación de la muestra hace referencia al mismo evento
            if (!cleaningsData[mIdx]) {
              cleaningsData[mIdx] = tratInSameMonth;
            }
          }
        }
      }
    });

    allCleaningsList.sort((a, b) => parseCleaningDate(a.fecha) - parseCleaningDate(b.fecha));

    setTorresData(monthsData);
    setTorresCleanings(cleaningsData);
    setTorresAllCleanings(allCleaningsList);
    setLoadingTorres(false);
  };

  const fetchClientDetails = async (client) => {
    setSelectedClient(client);
    setCurrentView('client_detail');
    setDetailStep('categories');
    setSelectedCategory(null);
    setSelectedYear(null);
    setSelectedMonth(null);
    setLoading(true);

    const { data: muestras } = await supabase
      .from('aquapp_muestras')
      .select('*')
      .eq('cliente_id', client.id)
      .order('created_at', { ascending: false });

    const { data: tratamientos } = await supabase
      .from('aquapp_tratamientos')
      .select('*')
      .eq('cliente_id', client.id)
      .order('created_at', { ascending: false });

    const { data: plagas } = await supabase
      .from('aquapp_plagas')
      .select('*')
      .eq('cliente_id', client.id)
      .order('created_at', { ascending: false });

    // Agrupar por tipo (Muestra Estandar, Torre, Tratamientos...)
    const grouped = [
      { id: 'Estandar', name: 'Muestras Estándar', iconType: 'Estandar', items: [] },
      { id: 'Torre', name: 'Muestras de Torre', iconType: 'Torre', items: [] },
      { id: 'Piscina', name: 'Muestras de Piscina', iconType: 'Piscina', items: [] },
      { id: 'Jacuzzi', name: 'Muestras de Jacuzzi', iconType: 'Jacuzzi', items: [] },
      { id: 'Tratamiento', name: 'Tratamientos Realizados', iconType: 'Tratamiento', items: [] },
      { id: 'Plagas', name: 'Avisos de Plagas', iconType: 'Bug', items: [] }
    ];

    (muestras || []).forEach(m => {
      const g = grouped.find(x => x.id.toLowerCase() === (m.tipo_muestra || '').toLowerCase());
      if (g) {
        // Normalize the capitalization so badges display correctly
        m.tipo_muestra = g.id;
        g.items.push(m);
      }
    });

    (tratamientos || []).forEach(t => {
      grouped.find(x => x.id === 'Tratamiento').items.push(t);
    });

    (plagas || []).forEach(p => {
      grouped.find(x => x.id === 'Plagas').items.push(p);
    });

    // Cargar también las muestras y tratamientos offline pendientes en el móvil para este cliente
    try {
      const offlineMuestrasQueue = JSON.parse(localStorage.getItem('offline_muestras_queue') || '[]');
      const offlineForClient = offlineMuestrasQueue.filter(m => 
        (client.id && m.cliente_id === client.id) || 
        (m.cliente_nombre && client.name && m.cliente_nombre.toLowerCase() === client.name.toLowerCase())
      );
      offlineForClient.forEach(m => {
        const tipoId = m.tipo_muestra || 'Estandar';
        const g = grouped.find(x => x.id.toLowerCase() === tipoId.toLowerCase()) || grouped[0];
        g.items.unshift({ ...m, _offline: true });
      });

      const offlineTratQueue = JSON.parse(localStorage.getItem('offline_tratamientos_queue') || '[]');
      const offlineTratForClient = offlineTratQueue.filter(t => 
        (client.id && t.cliente_id === client.id) || 
        (t.cliente_nombre && client.name && t.cliente_nombre.toLowerCase() === client.name.toLowerCase())
      );
      offlineTratForClient.forEach(t => {
        const g = grouped.find(x => x.id === 'Tratamiento');
        if (g) g.items.unshift({ ...t, _offline: true });
      });
    } catch (e) {}

    setClientData(grouped.filter(g => g.items.length > 0));
    setLoading(false);
  };

  const handleDeleteMuestra = async (id) => {
    if(!window.confirm("¿Seguro que quieres borrar esta muestra?")) return;
    await supabase.from('aquapp_muestras').delete().eq('id', id);
    try {
      const q = JSON.parse(localStorage.getItem('offline_muestras_queue') || '[]');
      const filtered = q.filter(x => x.id !== id && x._offlineId !== id);
      localStorage.setItem('offline_muestras_queue', JSON.stringify(filtered));
    } catch (e) {}
    window.__toast?.success("Muestra eliminada");
    fetchClientDetails(selectedClient);
  };

  const handleDeleteTratamiento = async (id) => {
    if(!window.confirm("¿Seguro que quieres borrar este tratamiento?")) return false;
    const { error } = await supabase.from('aquapp_tratamientos').delete().eq('id', id);
    if (!error) {
      setTratamientosRaw(prev => prev.filter(t => t.id !== id));
      setRecentTratamientos(prev => prev.filter(t => t.id !== id));
      if (selectedClient) fetchClientDetails(selectedClient);
      window.__toast?.success("Tratamiento eliminado");
      return true;
    } else {
      window.__toast?.error("Error al borrar el tratamiento");
      return false;
    }
  };

  const handleDeletePlaga = async (id) => {
    if(!window.confirm("¿Seguro que quieres borrar este aviso de plaga?")) return;
    await supabase.from('aquapp_plagas').delete().eq('id', id);
    fetchClientDetails(selectedClient);
  };

  const renderHistorial = () => {
    return (
      <div className="animate-fade-in" style={{ position: 'relative' }}>
        {/* Indicador flotante durante el scroll */}
        <div 
          className={`aq-scroll-letter-bubble ${isScrolling ? 'visible' : ''}`}
          aria-hidden="true"
        >
          <span className="aq-scroll-bubble-letter">{currentScrollLetter}</span>
          <span className="aq-scroll-bubble-label">Letra</span>
        </div>

        <div className="view-header">
          <h2>Muestras · Clientes ({filteredClients.length})</h2>
        </div>

        {offlinePendingCount > 0 && (
          <div 
            onClick={() => window.dispatchEvent(new CustomEvent('open-offline-queue'))}
            style={{
              margin: '0 0 14px 0',
              padding: '12px 14px',
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              gap: '10px'
            }}
            title="Toca para ver los registros guardados en tu móvil"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <Smartphone size={22} color="#d97706" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: '700', fontSize: '0.88rem', color: '#b45309', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {offlinePendingCount} {offlinePendingCount === 1 ? 'registro guardado en el móvil' : 'registros guardados en el móvil'}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#92400e', opacity: 0.9 }}>
                  Toca para ver la lista a salvo y sincronizar
                </div>
              </div>
            </div>
            <span style={{
              fontSize: '0.76rem',
              fontWeight: '700',
              color: '#ffffff',
              backgroundColor: '#d97706',
              padding: '5px 12px',
              borderRadius: '20px',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}>
              Ver cola
            </span>
          </div>
        )}

        <div className="search-box">
          <Search size={20} color="#64748b" />
          <input 
            type="text" 
            placeholder="Buscar cliente..." 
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
              <X size={18} />
            </button>
          )}
        </div>

        {/* Filtro Activos / Inactivos / Todos */}
        <div style={{ display: 'flex', gap: '8px', margin: '12px 0 14px 0', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setClientStatusFilter('activos')}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: clientStatusFilter === 'activos' ? '1px solid #0284c7' : '1px solid var(--border)',
              background: clientStatusFilter === 'activos' ? '#0284c7' : 'var(--bg-card)',
              color: clientStatusFilter === 'activos' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>Activos</span>
            <span style={{
              fontSize: '0.72rem',
              padding: '1px 6px',
              borderRadius: '999px',
              background: clientStatusFilter === 'activos' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.08)'
            }}>
              {countActivos}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setClientStatusFilter('inactivos')}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: clientStatusFilter === 'inactivos' ? '1px solid #d97706' : '1px solid var(--border)',
              background: clientStatusFilter === 'inactivos' ? '#d97706' : 'var(--bg-card)',
              color: clientStatusFilter === 'inactivos' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>Inactivos / Histórico</span>
            <span style={{
              fontSize: '0.72rem',
              padding: '1px 6px',
              borderRadius: '999px',
              background: clientStatusFilter === 'inactivos' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.08)'
            }}>
              {countInactivos}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setClientStatusFilter('todos')}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: clientStatusFilter === 'todos' ? '1px solid #6366f1' : '1px solid var(--border)',
              background: clientStatusFilter === 'todos' ? '#6366f1' : 'var(--bg-card)',
              color: clientStatusFilter === 'todos' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>Todos</span>
            <span style={{
              fontSize: '0.72rem',
              padding: '1px 6px',
              borderRadius: '999px',
              background: clientStatusFilter === 'todos' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.08)'
            }}>
              {clientes.length}
            </span>
          </button>
        </div>

        {/* Tira de salto rápido alfabético (A-Z) */}
        {availableLetters.length > 1 && (
          <div className="aq-alphabet-strip">
            {availableLetters.map(letter => (
              <button
                key={letter}
                type="button"
                className={`aq-alphabet-pill ${currentScrollLetter === letter ? 'active' : ''}`}
                onClick={() => scrollToLetter(letter)}
                title={`Saltar a letra ${letter}`}
              >
                {letter}
              </button>
            ))}
          </div>
        )}

        {/* Secciones agrupadas por letra con encabezados */}
        <div className="aq-letter-sections-wrapper">
          {groupedClients.map(({ letter, clients }) => (
            <div 
              key={letter} 
              id={`letter-sec-${letter}`} 
              className="aq-letter-section" 
              data-letter={letter}
            >
              <div className="aq-letter-section-header">
                <span className="aq-letter-badge">{letter}</span>
                <span className="aq-letter-count">
                  {clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}
                </span>
                <div className="aq-letter-divider-line" />
              </div>

              <div className="aq-clients-grid">
                {clients.map(client => (
                  <div 
                    key={client.id} 
                    className={`aq-client-tile ${!isClienteActivo(client) ? 'is-inactive' : ''}`}
                    onClick={() => fetchClientDetails(client)}
                  >
                    <div 
                      className="aq-client-avatar-circle" 
                      style={{ backgroundColor: getAvatarColor(client.name) }}
                    >
                      {client.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4 className="aq-client-tile-name">{client.name}</h4>
                      {!isClienteActivo(client) && (
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#d97706', background: 'rgba(245, 158, 11, 0.12)', padding: '1px 6px', borderRadius: '4px', display: 'inline-block', marginTop: '2px' }}>
                          Inactivo
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {filteredClients.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            <Search size={40} color="var(--text-faint)" style={{ marginBottom: '12px' }} />
            <p style={{ fontWeight: '700', fontSize: '1rem' }}>No se encontraron clientes para "{searchQuery}"</p>
          </div>
        )}
      </div>
    );
  };

  const groupCategoryItems = (items) => {
    const grouped = [];
    (items || []).forEach(item => {
      let year = "Desconocido";
      let month = "Desconocido";
      if (item.fecha && item.fecha.includes('/')) {
        const parts = item.fecha.split('/');
        year = parts[2];
        const monthIndex = parseInt(parts[1], 10) - 1;
        const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        month = monthNames[monthIndex] || "Desconocido";
      } else if (item.fecha && item.fecha.includes('-')) {
        const parts = item.fecha.split('T')[0].split('-');
        year = parts[0];
        const monthIndex = parseInt(parts[1], 10) - 1;
        const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        month = monthNames[monthIndex] || "Desconocido";
      }
      let yearObj = grouped.find(y => y.year === year);
      if (!yearObj) { yearObj = { year, months: [] }; grouped.push(yearObj); }
      let monthObj = yearObj.months.find(m => m.month === month);
      if (!monthObj) { monthObj = { month, items: [] }; yearObj.months.push(monthObj); }
      monthObj.items.push(item);
    });

    const monthOrder = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    grouped.forEach(yGroup => {
      yGroup.months.sort((a, b) => {
        return monthOrder.indexOf(b.month) - monthOrder.indexOf(a.month);
      });
      yGroup.months.forEach(mGroup => {
        mGroup.items.sort((a, b) => {
          // 1. Cronológico por hora de recogida
          const timeA = (a.hora || '').trim();
          const timeB = (b.hora || '').trim();
          if (timeA && timeB) {
            const cmp = timeA.localeCompare(timeB);
            if (cmp !== 0) return cmp;
          } else if (timeA && !timeB) {
            return -1;
          } else if (!timeA && timeB) {
            return 1;
          }
          // 2. Orden numérico de muestra
          const numA = parseInt((a.numero_muestra || '0').replace(/\D/g, ''), 10) || 0;
          const numB = parseInt((b.numero_muestra || '0').replace(/\D/g, ''), 10) || 0;
          if (numA !== numB) return numA - numB;
          return (a.created_at || '').localeCompare(b.created_at || '');
        });
      });
    });

    grouped.sort((a, b) => {
      if (a.year === 'Desconocido') return 1;
      if (b.year === 'Desconocido') return -1;
      return parseInt(b.year) - parseInt(a.year);
    });

    return grouped;
  };

  const getCorrelativeMuestraLabel = (item, index) => {
    const rawNum = (item.numero_muestra || '').trim();
    const tipo = item.tipo_muestra || 'Estándar';
    let defaultPrefix = 'Muestra';
    if (tipo === 'Torre') defaultPrefix = 'Torre';
    if (tipo === 'Piscina') defaultPrefix = 'Piscina';
    if (tipo === 'Jacuzzi') defaultPrefix = 'Jacuzzi';

    const isDefaultFormat = !rawNum || 
      /^muestra\s*\d*$/i.test(rawNum) || 
      /^torre\s*\d*$/i.test(rawNum) || 
      /^piscina\s*\d*$/i.test(rawNum) || 
      /^jacuzzi\s*\d*$/i.test(rawNum) ||
      /^\d+$/.test(rawNum);

    if (isDefaultFormat) {
      return `${defaultPrefix} ${index + 1}`;
    }
    return rawNum;
  };

  const renderClientDetail = () => {
    if (!selectedClient) return null;

    const activeCat = clientData.find(c => c.id === selectedCategory) || clientData[0];
    const yearGroups = activeCat ? groupCategoryItems(activeCat.items) : [];
    const activeYearGroup = yearGroups.find(y => y.year === selectedYear) || yearGroups[0];
    const activeMonthGroup = activeYearGroup?.months?.find(m => m.month === selectedMonth) || activeYearGroup?.months?.[0];

    const currentYearVal = activeYearGroup?.year;
    const currentMonthVal = activeMonthGroup?.month;

    return (
      <div className="animate-fade-in aq-client-detail-view">
        {/* Back navigation header */}
        <div className="view-header" style={{ marginBottom: '16px' }}>
          <button className="icon-btn" onClick={() => setCurrentView('historial')} title="Volver al listado de clientes">
            <ChevronDown style={{ transform: 'rotate(90deg)' }} size={24} />
          </button>
          <h2>{selectedClient.name}</h2>
        </div>

        {/* Hero Client Card (Mockup Style) */}
        <div className="aq-detail-hero-card animate-fade-in">
          <div 
            className="aq-detail-avatar-circle"
            style={{ backgroundColor: getAvatarColor(selectedClient.name) }}
          >
            {selectedClient.name ? selectedClient.name.substring(0, 2).toUpperCase() : '??'}
          </div>
          <div className="aq-detail-hero-info">
            <h3 className="aq-detail-hero-title">{selectedClient.name}</h3>
            {selectedClient.address && (
              <p className="aq-detail-hero-address">{selectedClient.address}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => openMapsForClient(selectedClient.name, selectedClient.address)}
            style={{
              marginLeft: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)',
              color: '#ffffff',
              borderRadius: '999px',
              border: 'none',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(14, 165, 233, 0.3)',
              flexShrink: 0
            }}
            title={`Iniciar ruta hacia ${selectedClient.name} (Google Maps / Waze)`}
          >
            <Navigation size={14} /> Cómo llegar
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Cargando registros...</div>
        ) : clientData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            No hay registros para este cliente. Añade uno pulsando el botón +
          </div>
        ) : (
          <div className="aq-pills-navigation-container animate-fade-in">
            {/* 1. Category Pills Row */}
            <div className="aq-category-pills-row">
              {clientData.map(category => {
                const CatIcon = IconMap[category.iconType] || Box;
                const isSelected = (activeCat?.id === category.id);
                const catColor = ColorMap[category.iconType] || '#4f46e5';

                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`aq-category-pill ${isSelected ? 'active' : ''}`}
                    style={{
                      '--cat-color': catColor
                    }}
                    onClick={() => {
                      setSelectedCategory(category.id);
                      setSelectedYear(null);
                      setSelectedMonth(null);
                    }}
                  >
                    <div className="aq-cat-icon-wrap">
                      <CatIcon size={18} />
                    </div>
                    <span className="aq-cat-name">{category.name}</span>
                    <span className="aq-cat-count">({category.items.length})</span>
                  </button>
                );
              })}
            </div>

            {/* 2. Year Pills Row */}
            {yearGroups.length > 0 && (
              <div className="aq-years-pills-row animate-fade-in">
                {yearGroups.map(yGroup => {
                  const isYearSelected = (currentYearVal === yGroup.year);
                  const totalInYear = yGroup.months.reduce((acc, m) => acc + m.items.length, 0);

                  return (
                    <button
                      key={yGroup.year}
                      type="button"
                      className={`aq-year-pill ${isYearSelected ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedYear(yGroup.year);
                        setSelectedMonth(null);
                      }}
                    >
                      <span className="aq-year-label">{yGroup.year}</span>
                      {totalInYear > 0 && (
                        <span className="aq-year-badge">{totalInYear}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3. Month Pills Row (Colored with counts) */}
            {activeYearGroup?.months?.length > 0 && (
              <div className="aq-months-pills-row animate-fade-in">
                {activeYearGroup.months.map(mGroup => {
                  const isMonthSelected = (currentMonthVal === mGroup.month);
                  const monthColor = getMonthColor(mGroup.month);
                  const abbr = getMonthAbbr(mGroup.month);

                  return (
                    <button
                      key={mGroup.month}
                      type="button"
                      className={`aq-month-pill ${isMonthSelected ? 'active' : ''}`}
                      style={{
                        '--month-color': monthColor
                      }}
                      onClick={() => setSelectedMonth(mGroup.month)}
                      title={`${mGroup.month} (${mGroup.items.length} registros)`}
                    >
                      <span className="aq-month-name">{abbr}</span>
                      <span className="aq-month-count">{mGroup.items.length}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 4. Active Month Cards Grid */}
            {activeMonthGroup?.items?.length > 0 ? (
              <div className="unified-cards-grid animate-fade-in" style={{ marginTop: '24px' }}>
                {activeMonthGroup.items.map((item, itemIdx) => {
                  const displayDate = formatDisplayDate(item.fecha);
                  const displayTime = item.hora ? item.hora.substring(0, 5) : '-';

                  if (activeCat?.id === 'Tratamiento') {
                    const tratStyle = getTratamientoStyle(item.tipo_tratamiento);
                    const motStyle = getMotivoStyle(item.motivo);
                    const dotColor = motStyle.isHigh ? '#ef4444' : '#10b981';

                    return (
                      <div key={item.id} className="unified-card">
                        <div className="unified-card-top">
                          <div className="unified-card-top-left">
                            <div className="unified-card-dot" style={{ backgroundColor: dotColor }} />
                            <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '1.05rem' }}>
                              {item.cliente_nombre || selectedClient?.name || 'Cliente'}
                            </span>
                          </div>
                          <div className="unified-card-meta" style={{ margin: 0 }}>
                            <span>{displayDate}</span>
                            {displayTime !== '-' && <span>{displayTime}</span>}
                          </div>
                        </div>

                        <div className="trat-badges-row" style={{ marginTop: '8px' }}>
                          <span className="trat-badge-tipo" style={{ background: tratStyle.bg, color: tratStyle.color }}>
                            {tratStyle.label}
                          </span>
                          <span className={`trat-badge-motivo ${motStyle.isHigh ? 'recuento-alto' : 'prevencion'}`}>
                            {motStyle.label}
                          </span>
                        </div>

                        {(() => {
                          const { antes, despues, cleanNotas } = parseTratamientoFotos(item);
                          return (
                            <>
                              {cleanNotas && cleanNotas.trim() !== '' && cleanNotas.toLowerCase() !== 'null' && (
                                <div className="unified-card-notes">
                                  <strong>Notas:</strong> {cleanNotas}
                                </div>
                              )}
                              {(antes || despues) && (
                                <div className="aq-trat-photos-grid">
                                  {antes && (
                                    <div 
                                      className="aq-trat-photo-item"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setZoomedImage({ url: antes, title: `Foto ANTES · ${item.cliente_nombre || selectedClient?.name || 'Limpieza'}` });
                                      }}
                                      title="Pulsar para ampliar foto Antes"
                                    >
                                      <span className="aq-photo-badge before">ANTES</span>
                                      <img src={antes} alt="Foto Antes" loading="lazy" />
                                    </div>
                                  )}
                                  {despues && (
                                    <div 
                                      className="aq-trat-photo-item"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setZoomedImage({ url: despues, title: `Foto DESPUÉS · ${item.cliente_nombre || selectedClient?.name || 'Limpieza'}` });
                                      }}
                                      title="Pulsar para ampliar foto Después"
                                    >
                                      <span className="aq-photo-badge after">DESPUÉS</span>
                                      <img src={despues} alt="Foto Después" loading="lazy" />
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          );
                        })()}

                        <div className="unified-card-footer admin-only">
                          <button 
                            className="card-action-icon-btn edit" 
                            title="Editar"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'tratamiento' } }));
                            }}
                          >
                            <Edit3 size={15}/>
                          </button>
                          <button 
                            className="card-action-icon-btn delete" 
                            title="Borrar"
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              handleDeleteTratamiento(item.id); 
                            }}
                          >
                            <Trash2 size={15}/>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (activeCat?.id === 'Plagas') {
                    return (
                      <div key={item.id} className="unified-card">
                        <div className="unified-card-top">
                          <div className="unified-card-top-left">
                            <div className="unified-card-dot" style={{ backgroundColor: '#10b981' }} />
                            <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '1.05rem' }}>
                              {item.cliente_nombre || selectedClient?.name || 'Cliente'}
                            </span>
                          </div>
                          <div className="unified-card-meta" style={{ margin: 0 }}>
                            <span>{displayDate}</span>
                            {displayTime !== '-' && <span>{displayTime}</span>}
                          </div>
                        </div>

                        <div className="trat-badges-row" style={{ marginTop: '8px' }}>
                          <span className="trat-badge-tipo" style={{ background: '#d1fae5', color: '#047857' }}>
                            <Bug size={14} style={{ marginRight: '4px' }}/> {item.tipo_actuacion || 'Aviso de Plaga'}
                          </span>
                        </div>

                        {item.descripcion && (
                          <div className="unified-card-notes">
                            <strong>Notas:</strong> {item.descripcion}
                          </div>
                        )}

                        <div className="unified-card-footer admin-only">
                          <button 
                            className="card-action-icon-btn edit" 
                            title="Editar"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'plaga' } }));
                            }}
                          >
                            <Edit3 size={15}/>
                          </button>
                          <button 
                            className="card-action-icon-btn delete" 
                            title="Borrar"
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              handleDeletePlaga(item.id); 
                            }}
                          >
                            <Trash2 size={15}/>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // Muestras (Estandar, Torre, Piscina, Jacuzzi...)
                  const tipo = item.tipo_muestra || 'Estándar';
                  const tipoBadgeClass = tipo === 'Torre' ? 'badge-tipo-torre' : tipo === 'Piscina' ? 'badge-tipo-piscina' : tipo === 'Jacuzzi' ? 'badge-tipo-jacuzzi' : 'badge-tipo-estandar';
                  const isTorre = tipo === 'Torre';

                  return (
                    <div key={item.id} className="unified-card">
                      {/* Top: Muestra num + Badges */}
                      <div className="unified-card-top">
                        <div className="unified-card-top-left">
                          <span>{getCorrelativeMuestraLabel(item, itemIdx)}</span>
                        </div>
                        <div className="unified-card-top-right">
                          {item._offline && (
                            <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              📱 Guardada en móvil
                            </span>
                          )}
                          <span className={`badge-tipo-pill ${tipoBadgeClass}`}>
                            <Droplet size={12}/> {tipo}
                          </span>
                          {item.cod_envase && (
                            <span className="badge-envase-pill">
                              #{item.cod_envase}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Main Title: Ubicación / Descripción */}
                      <h3 className="unified-card-title">
                        {item.descripcion || 'Sin descripción'}
                      </h3>

                      {/* Date & Time */}
                      <div className="unified-card-meta">
                        <span className="unified-card-meta-item">
                          <Clock size={13}/> {displayTime}
                        </span>
                        <span className="unified-card-meta-item">
                          <Calendar size={13}/> {displayDate}
                        </span>
                      </div>

                      {/* 2x2 Parameter Capsules */}
                      {isTorre ? (
                        <div className="sample-capsules-grid">
                          <div className="sample-capsule ph">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><FlaskConical size={15}/></div>
                              <span className="capsule-label">PH</span>
                            </div>
                            <span className="capsule-value">{item.ph || '-'}</span>
                          </div>
                          <div className="sample-capsule temp">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Thermometer size={15}/></div>
                              <span className="capsule-label">TEMP</span>
                            </div>
                            <span className="capsule-value">{item.temp ? `${item.temp}°` : '-'}</span>
                          </div>
                          <div className="sample-capsule cond">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Zap size={15}/></div>
                              <span className="capsule-label">COND.</span>
                            </div>
                            <span className="capsule-value">{item.conductividad || '-'}</span>
                          </div>
                          <div className="sample-capsule turb">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Waves size={15}/></div>
                              <span className="capsule-label">TURB.</span>
                            </div>
                            <span className="capsule-value">{item.turbidez || '-'}</span>
                          </div>
                          <div className="sample-capsule hierro">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Box size={15}/></div>
                              <span className="capsule-label">HIERRO</span>
                            </div>
                            <span className="capsule-value">{item.hierro || '-'}</span>
                          </div>
                          <div className="sample-capsule f8583">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Droplet size={15}/></div>
                              <span className="capsule-label">F-8583</span>
                            </div>
                            <span className="capsule-value">{item.f_8583_kit || '-'}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="sample-capsules-grid">
                          <div className="sample-capsule ph">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><FlaskConical size={15}/></div>
                              <span className="capsule-label">PH</span>
                            </div>
                            <span className="capsule-value">{item.ph || '-'}</span>
                          </div>
                          <div className="sample-capsule temp">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Thermometer size={15}/></div>
                              <span className="capsule-label">TEMP</span>
                            </div>
                            <span className="capsule-value">{item.temp ? `${item.temp}°` : '-'}</span>
                          </div>
                          <div className="sample-capsule cloro">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Droplet size={15}/></div>
                              <span className="capsule-label">CLORO</span>
                            </div>
                            <span className="capsule-value">{item.cloro || item.cloro_libre || '-'}</span>
                          </div>
                          <div className="sample-capsule hierro">
                            <div className="capsule-left">
                              <div className="capsule-icon-circle"><Box size={15}/></div>
                              <span className="capsule-label">HIERRO</span>
                            </div>
                            <span className="capsule-value">{item.hierro || '0'}</span>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="unified-card-footer admin-only">
                        <button 
                          className="card-action-icon-btn edit" 
                          title="Editar"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'muestra' } }));
                          }}
                        >
                          <Edit3 size={15}/>
                        </button>
                        <button 
                          className="card-action-icon-btn delete" 
                          title="Borrar"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            handleDeleteMuestra(item.id); 
                          }}
                        >
                          <Trash2 size={15}/>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                No hay registros para este período seleccionado.
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const handleCargarTratamientos = async () => {
    setLoadingTratTab(true);
    let tratamientos = [];
    try {
      const { data, error } = await supabase
        .from('aquapp_tratamientos')
        .select('*')
        .order('fecha', { ascending: false });

      if (!error && data) {
        tratamientos = data;
      }
    } catch (e) {
      console.warn("handleCargarTratamientos offline / error de red:", e);
    }

    // Unir tratamientos guardados localmente pendientes de sincronizar
    try {
      const offlineQueue = JSON.parse(localStorage.getItem('offline_tratamientos_queue') || '[]');
      if (offlineQueue.length > 0) {
        const offlineMapped = offlineQueue.map(t => ({ ...t, _offline: true }));
        tratamientos = [...offlineMapped, ...tratamientos];
      }
    } catch (e) {}

    setTratamientosRaw(tratamientos);
    setLoadingTratTab(false);
  };

  const renderTratamientoCard = (item) => {
    const theme = getTratamientoTheme(item.tipo_tratamiento);
    const IconComponent = theme.icon;
    const { antes, despues, cleanNotas, companero } = parseTratamientoFotos(item);
    const motStyle = getMotivoStyle(item.motivo, companero);
    const displayDate = formatDisplayDate(item.fecha);
    const displayTime = item.hora ? item.hora.substring(0, 5) : '-';

    return (
      <div key={item.id} className="aq-trat-card">
        {/* Top Veil / Header with subtle color gradient */}
        <div className="aq-trat-card-veil" style={{ background: theme.veil, borderBottomColor: theme.border }}>
          <div className="aq-trat-veil-top">
            <div className="aq-trat-client-row">
              <div className="aq-trat-dot" style={{ backgroundColor: theme.color }} />
              <h4 className="aq-trat-client-name" title={item.cliente_nombre || 'Cliente Desconocido'}>
                {item.cliente_nombre || 'Cliente Desconocido'}
              </h4>
            </div>
            <div className="aq-trat-icon-badge" style={{ color: theme.color, borderColor: theme.border }}>
              <IconComponent size={15} />
            </div>
          </div>

          <div className="aq-trat-badges-group">
            {item._offline && (
              <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                📱 Guardado en móvil
              </span>
            )}
            <span 
              className="aq-trat-badge-tipo"
              style={{ 
                backgroundColor: theme.bgBadge, 
                color: theme.badgeText, 
                borderColor: theme.border 
              }}
            >
              <IconComponent size={12} style={{ marginRight: '4px' }} />
              {theme.label}
            </span>
            <span 
              className="aq-trat-badge-motivo"
              style={{ 
                backgroundColor: motStyle.bg, 
                color: motStyle.color 
              }}
            >
              {motStyle.label}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="aq-trat-card-body">
          <div className="aq-trat-meta-chips">
            <span className="aq-trat-chip">
              <Calendar size={13} />
              <span>{displayDate}</span>
            </span>
            {displayTime !== '-' && (
              <span className="aq-trat-chip">
                <Clock size={13} />
                <span>{displayTime}</span>
              </span>
            )}
            {item.muestra_recogida && (
              <span className="aq-trat-chip muestra-tag">
                <FlaskConical size={13} />
                <span>Muestra tomada</span>
              </span>
            )}
          </div>

          {(() => {
            const { antes, despues, cleanNotas } = parseTratamientoFotos(item);
            return (
              <>
                {cleanNotas && cleanNotas.trim() !== '' && cleanNotas.toLowerCase() !== 'null' && (
                  <div className="aq-trat-notes-box">
                    <strong>Notas:</strong> {cleanNotas}
                  </div>
                )}
                {(antes || despues) && (
                  <div className="aq-trat-photos-grid">
                    {antes && (
                      <div 
                        className="aq-trat-photo-item"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedImage({ url: antes, title: `Foto ANTES · ${item.cliente_nombre || 'Limpieza'}` });
                        }}
                        title="Pulsar para ampliar foto Antes"
                      >
                        <span className="aq-photo-badge before">ANTES</span>
                        <img src={antes} alt="Foto Antes" loading="lazy" />
                      </div>
                    )}
                    {despues && (
                      <div 
                        className="aq-trat-photo-item"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedImage({ url: despues, title: `Foto DESPUÉS · ${item.cliente_nombre || 'Limpieza'}` });
                        }}
                        title="Pulsar para ampliar foto Después"
                      >
                        <span className="aq-photo-badge after">DESPUÉS</span>
                        <img src={despues} alt="Foto Después" loading="lazy" />
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}

          {/* Footer actions */}
          <div className="unified-card-footer admin-only">
            <button 
              className="card-action-icon-btn edit" 
              title="Editar Tratamiento"
              onClick={(e) => {
                e.stopPropagation();
                window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'tratamiento' } }));
              }}
            >
              <Edit3 size={15} />
            </button>
            <button 
              className="card-action-icon-btn delete" 
              title="Borrar Tratamiento"
              onClick={(e) => { 
                e.stopPropagation(); 
                handleDeleteTratamiento(item.id); 
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderTratamientosCalendarioAnual = () => {
    const {
      nowYear,
      nowMonthIdx,
      monthName: nowMonthName,
      doneThisMonth,
      pendingThisMonth,
      overdueThisYear,
      prevYearTotalInMonth,
      prevYearTotalAll,
      dismissedCountForCalYear
    } = currentMonthBannerData;

    const calFiltrosNoTorres = [
      { id: 'todos', label: 'Todos', filterVal: null, icon: BookOpen, color: '#4f46e5' },
      { id: 'hiper', label: 'Hipercloración', filterVal: 'hiper', icon: Droplet, color: '#9333ea' },
      { id: 'choque', label: 'Choque Térmico', filterVal: 'choque', icon: Thermometer, color: '#db2777' },
      { id: 'dep', label: 'Limp. Depósitos', filterVal: 'dep', icon: Waves, color: '#059669' }
    ];

    return (
      <div className="aq-cal-anual-wrap animate-fade-in">
        {/* Panel destacado del Mes en Curso y Control Anual */}
        <div className="aq-cal-current-banner">
          <div className="aq-cal-banner-head">
            <div className="aq-cal-banner-title-group">
              <span className="aq-cal-banner-pulse" aria-hidden="true" />
              <div>
                <h3 className="aq-cal-banner-title">
                  Mes en curso: <strong>{nowMonthName} {nowYear}</strong>
                </h3>
                <p className="aq-cal-banner-sub">
                  Control anual de tratamientos (sin torres): comprueba si ya se hicieron en cualquier mes de {nowYear}
                </p>
              </div>
            </div>
            <div className="aq-cal-banner-badges">
              <span className="aq-cal-stat-badge done">
                <CheckCircle2 size={14} /> {doneThisMonth.length} {doneThisMonth.length === 1 ? 'realizado' : 'realizados'} en {nowMonthName}
              </span>
              {overdueThisYear.length > 0 && (
                <span className="aq-cal-stat-badge overdue">
                  <AlertTriangle size={14} /> {overdueThisYear.length} sin hacer de meses previos
                </span>
              )}
              {pendingThisMonth.length > 0 && (
                <span className="aq-cal-stat-badge pending">
                  <AlertTriangle size={14} /> {pendingThisMonth.length} {pendingThisMonth.length === 1 ? 'toca' : 'tocan'} en {nowMonthName}
                </span>
              )}
              {overdueThisYear.length === 0 && pendingThisMonth.length === 0 && (prevYearTotalInMonth > 0 || prevYearTotalAll > 0) && (
                <span className="aq-cal-stat-badge clear">
                  <CheckCircle2 size={14} /> ¡Todo al día en {nowYear}!
                </span>
              )}
              {calTratYear !== nowYear && (
                <button
                  type="button"
                  className="aq-cal-jump-btn"
                  onClick={() => setCalTratYear(nowYear)}
                >
                  Ir a {nowYear}
                </button>
              )}
            </div>
          </div>

          <div className="aq-cal-banner-columns">
            <div className="aq-cal-banner-block">
              <span className="aq-cal-block-label">Realizados en {nowMonthName} {nowYear}</span>
              {doneThisMonth.length === 0 ? (
                <p className="aq-cal-block-empty">Aún no hay tratamientos registrados en {nowMonthName} {nowYear}.</p>
              ) : (
                <div className="aq-cal-banner-pills">
                  {doneThisMonth.map(item => {
                    const theme = getTratamientoTheme(item.tipo_tratamiento);
                    const { companero, isCompanero } = parseTratamientoFotos(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`aq-cal-pill ${isCompanero ? 'is-companero' : ''}`}
                        style={{
                          '--pill-bg': theme.bgBadge,
                          '--pill-color': theme.badgeText,
                          '--pill-border': theme.border,
                          '--pill-dot': theme.color
                        }}
                        onClick={() => {
                          setShowCompaneroForm(false);
                          setSelectedCalTratModal({ item, isPendingRenewal: false, isOverdue: false, targetYear: nowYear });
                        }}
                        title={`${item.cliente_nombre || 'Cliente'} · ${theme.label} · ${formatDisplayDate(item.fecha)}${isCompanero ? ` · Compañero: ${companero || 'Otro técnico'}` : ''}`}
                      >
                        <span className="aq-cal-pill-dot" />
                        <span className="aq-cal-pill-name">{item.cliente_nombre || 'Cliente'}</span>
                        {isCompanero && (
                          <span className="aq-cal-pill-comp">
                            <UserCheck size={10} /> {companero || 'Comp.'}
                          </span>
                        )}
                        <span className="aq-cal-pill-meta">{getRecordDayNum(item.fecha) || ''}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {overdueThisYear.length > 0 && (
              <div className="aq-cal-banner-block overdue-block">
                <span className="aq-cal-block-label overdue">
                  Sin hacer todavía en {nowYear} (de meses anteriores de {nowYear - 1})
                </span>
                <div className="aq-cal-banner-pills">
                  {overdueThisYear.map(item => {
                    const theme = getTratamientoTheme(item.tipo_tratamiento);
                    const prevMonthIdx = getRecordMonthIndex(item.fecha);
                    const prevMonthAbbr = prevMonthIdx >= 0 ? getMonthAbbr(MONTH_NAMES_FULL[prevMonthIdx]) : '';
                    return (
                      <button
                        key={`banner-overdue-${item.id}`}
                        type="button"
                        className="aq-cal-pill is-overdue"
                        style={{ '--pill-dot': theme.color }}
                        onClick={() => setSelectedCalTratModal({ item, isPendingRenewal: true, isOverdue: true, targetYear: nowYear })}
                        title={`Realizado el ${formatDisplayDate(item.fecha)} (${theme.label}). Aún sin registrar en ${nowYear}. Pulsa para ver u omitir`}
                      >
                        <span className="aq-cal-pill-dot" />
                        <span className="aq-cal-pill-name">{item.cliente_nombre || 'Cliente'}</span>
                        <span className="aq-cal-pill-meta">{prevMonthAbbr} {String(nowYear - 1).slice(-2)}'</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {pendingThisMonth.length > 0 && (
              <div className="aq-cal-banner-block pending-block">
                <span className="aq-cal-block-label pending">
                  Toca renovar este mes (hechos en {nowMonthName} {nowYear - 1})
                </span>
                <div className="aq-cal-banner-pills">
                  {pendingThisMonth.map(item => {
                    const theme = getTratamientoTheme(item.tipo_tratamiento);
                    return (
                      <button
                        key={`banner-pend-${item.id}`}
                        type="button"
                        className="aq-cal-pill is-pending"
                        style={{ '--pill-dot': theme.color }}
                        onClick={() => setSelectedCalTratModal({ item, isPendingRenewal: true, isOverdue: false, targetYear: nowYear })}
                        title={`Realizado el ${formatDisplayDate(item.fecha)} (${theme.label}). Pulsa para ver o marcar como hecho por compañero`}
                      >
                        <span className="aq-cal-pill-dot" />
                        <span className="aq-cal-pill-name">{item.cliente_nombre || 'Cliente'}</span>
                        <span className="aq-cal-pill-meta">{String(nowYear - 1).slice(-2)}'</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Barra de controles del Calendario Anual */}
        <div className="aq-cal-controls">
          <div className="aq-cal-controls-top">
            {/* Selector de año clásico */}
            <div className="aq-cal-year-nav">
              <button
                type="button"
                className="aq-cal-year-arrow"
                onClick={() => setCalTratYear(y => y - 1)}
                title="Año anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="aq-cal-year-display">{calTratYear}</span>
              <button
                type="button"
                className="aq-cal-year-arrow"
                onClick={() => setCalTratYear(y => y + 1)}
                title="Año siguiente"
              >
                <ChevronRight size={16} />
              </button>
              <div className="aq-cal-year-quick">
                {calAvailableYears.map(y => (
                  <button
                    key={y}
                    type="button"
                    className={`aq-trat-year-pill ${calTratYear === y ? 'active' : ''}`}
                    onClick={() => setCalTratYear(y)}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>

            {/* Interruptor opcional de pendientes del año anterior */}
            <div className="aq-cal-toggles-right">
              <label className="aq-cal-toggle-switch" title={`Muestra en borde discontinuo los clientes atendidos en ${calTratYear - 1} que aún no tienen tratamiento en ${calTratYear}`}>
                <input
                  type="checkbox"
                  checked={showPrevYearPending}
                  onChange={(e) => handleToggleShowPrevPending(e.target.checked)}
                />
                <span className="aq-cal-switch-track" aria-hidden="true">
                  <span className="aq-cal-switch-thumb" />
                </span>
                <span className="aq-cal-toggle-text">
                  Ver pendientes de {calTratYear - 1}
                </span>
              </label>

              {dismissedCountForCalYear > 0 && (
                <button
                  type="button"
                  className="aq-cal-restore-btn"
                  onClick={() => handleRestoreDismissedForYear(calTratYear)}
                  title={`Volver a mostrar los ${dismissedCountForCalYear} cliente(s) omitidos en ${calTratYear}`}
                >
                  <RotateCcw size={13} />
                  <span>Omitidos ({dismissedCountForCalYear})</span>
                </button>
              )}
            </div>
          </div>

          <div className="aq-cal-controls-bottom">
            {/* Leyenda interactiva por color (sin Torres) */}
            <div className="aq-trat-pills-scroll" style={{ marginBottom: 0 }}>
              {calFiltrosNoTorres.map(f => {
                const Icon = f.icon;
                const count = calLegendCounts[f.id] ?? 0;
                const isActive = calTratFiltro === f.filterVal;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCalTratFiltro(f.filterVal)}
                    className={`aq-trat-pill ${isActive ? 'active' : ''}`}
                    style={{ '--pill-color': f.color }}
                  >
                    <span className="aq-cal-legend-dot" style={{ backgroundColor: f.color }} />
                    <Icon size={14} />
                    <span>{f.label}</span>
                    <span className="aq-trat-pill-badge">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Buscador rápido en calendario */}
            <div className="aq-trat-search-box aq-cal-search">
              <Search size={16} className="aq-trat-search-icon" />
              <input
                type="text"
                placeholder="Filtrar cliente en el calendario..."
                value={calTratSearch}
                onChange={(e) => setCalTratSearch(e.target.value)}
              />
              {calTratSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setCalTratSearch('')}
                  title="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cuadrícula clásica de los 12 meses */}
        {loadingTratTab ? (
          <div className="aq-trat-loading-state">
            <div className="aq-spinner" />
            <p>Cargando calendario anual...</p>
          </div>
        ) : (
          <div className="aq-cal-year-grid">
            {calMonthsGridData.map(m => {
              const isCurrentMonthCard = calTratYear === nowYear && m.monthIdx === nowMonthIdx;
              const hasPendingVisible = showPrevYearPending && m.pending.length > 0;
              const isEmptyMonth = m.done.length === 0 && !hasPendingVisible;

              return (
                <div
                  key={m.monthName}
                  className={`aq-cal-month-card ${isCurrentMonthCard ? 'is-current-month' : ''}`}
                  style={{ '--month-accent': m.color }}
                >
                  <div className="aq-cal-month-header">
                    <div className="aq-cal-month-title-wrap">
                      <span className="aq-cal-month-name">{m.monthName}</span>
                      {isCurrentMonthCard && (
                        <span className="aq-cal-now-badge">MES ACTUAL</span>
                      )}
                    </div>
                    <div className="aq-cal-month-counters">
                      <span className={`aq-cal-month-count ${m.done.length > 0 ? 'has-items' : ''}`}>
                        {m.done.length}
                      </span>
                      {hasPendingVisible && (
                        <span className="aq-cal-month-pending-count" title={`${m.pending.length} pendiente(s) de ${calTratYear - 1}`}>
                          +{m.pending.length}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="aq-cal-month-body">
                    {isEmptyMonth ? (
                      <div className="aq-cal-month-empty">Sin tratamientos</div>
                    ) : (
                      <>
                        {m.done.map(item => {
                          const theme = getTratamientoTheme(item.tipo_tratamiento);
                          const { companero, isCompanero } = parseTratamientoFotos(item);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className={`aq-cal-pill ${isCompanero ? 'is-companero' : ''}`}
                              style={{
                                '--pill-bg': theme.bgBadge,
                                '--pill-color': theme.badgeText,
                                '--pill-border': theme.border,
                                '--pill-dot': theme.color
                              }}
                              onClick={() => {
                                setShowCompaneroForm(false);
                                setSelectedCalTratModal({ item, isPendingRenewal: false, targetYear: calTratYear });
                              }}
                              title={`${item.cliente_nombre || 'Cliente'} · ${theme.label} · ${formatDisplayDate(item.fecha)}${isCompanero ? ` · Compañero: ${companero || 'Otro técnico'}` : ''}`}
                            >
                              <span className="aq-cal-pill-dot" />
                              <span className="aq-cal-pill-name">{item.cliente_nombre || 'Cliente'}</span>
                              {isCompanero && (
                                <span className="aq-cal-pill-comp">
                                  <UserCheck size={10} /> {companero || 'Comp.'}
                                </span>
                              )}
                              {getRecordDayNum(item.fecha) > 0 && (
                                <span className="aq-cal-pill-meta">{getRecordDayNum(item.fecha)}</span>
                              )}
                              {item._offline && <span className="aq-cal-pill-meta">📱</span>}
                            </button>
                          );
                        })}

                        {hasPendingVisible && (
                          <>
                            {m.done.length > 0 && (
                              <div className="aq-cal-pending-divider">
                                <span>Pendiente {calTratYear - 1}</span>
                              </div>
                            )}
                            {m.pending.map(item => {
                              const theme = getTratamientoTheme(item.tipo_tratamiento);
                              return (
                                <button
                                  key={`pend-${m.monthIdx}-${item.id}`}
                                  type="button"
                                  className="aq-cal-pill is-pending"
                                  style={{ '--pill-dot': theme.color }}
                                  onClick={() => setSelectedCalTratModal({ item, isPendingRenewal: true, targetYear: calTratYear })}
                                  title={`Hecho el ${formatDisplayDate(item.fecha)} (${theme.label}). Pulsa para registrar o omitir este año`}
                                >
                                  <span className="aq-cal-pill-dot" />
                                  <span className="aq-cal-pill-name">{item.cliente_nombre || 'Cliente'}</span>
                                  <span className="aq-cal-pill-meta">{String(calTratYear - 1).slice(-2)}'</span>
                                </button>
                              );
                            })}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderTratamientosTab = () => {
    return (
      <div className="aq-trat-section animate-fade-in">
        {/* Header Row */}
        <div className="aq-trat-header-row">
          <div>
            <h2 className="aq-trat-title">Historial de Tratamientos</h2>
            <p className="aq-trat-subtitle">Gestión y registro normativo de hipercloraciones, choques y limpiezas</p>
          </div>
          <button 
            className="aq-trat-btn-new"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('open-universal-form', { 
                detail: { type: 'muestra', mode: 'tratamiento' } 
              }));
            }}
          >
            <PlusCircle size={18} />
            <span>NUEVO TRATAMIENTO</span>
          </button>
        </div>

        {/* Sub-pestañas: Historial vs Calendario Anual */}
        <div className="aq-trat-subtabs" role="tablist" aria-label="Vistas de tratamientos">
          <button
            type="button"
            role="tab"
            aria-selected={tratamientosSubTab === 'historial'}
            className={`aq-trat-subtab-btn ${tratamientosSubTab === 'historial' ? 'active' : ''}`}
            onClick={() => setTratamientosSubTab('historial')}
          >
            <List size={15} />
            <span>Historial</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tratamientosSubTab === 'calendario'}
            className={`aq-trat-subtab-btn ${tratamientosSubTab === 'calendario' ? 'active' : ''}`}
            onClick={() => setTratamientosSubTab('calendario')}
          >
            <CalendarDays size={15} />
            <span>Calendario Anual</span>
            {currentMonthBannerData.totalAlertCount > 0 && (
              <span className={`aq-trat-subtab-badge ${currentMonthBannerData.overdueThisYear.length > 0 ? 'overdue' : 'pending'}`}>
                {currentMonthBannerData.totalAlertCount}
              </span>
            )}
          </button>
        </div>

        {tratamientosSubTab === 'calendario' ? (
          renderTratamientosCalendarioAnual()
        ) : (
          <>
            {/* Tipo Filters (Pills) */}
        <div className="aq-trat-pills-scroll">
          {TRAT_FILTROS.map(f => {
            const Icon = f.icon;
            const count = tratTypeCounts[f.id] ?? 0;
            const isActive = selectedFiltroTrat === f.filterVal;
            return (
              <button
                key={f.id}
                onClick={() => {
                  setSelectedFiltroTrat(f.filterVal);
                  setSelectedTratMonth('todos');
                }}
                className={`aq-trat-pill ${isActive ? 'active' : ''}`}
                style={{
                  '--pill-color': f.color
                }}
              >
                <Icon size={15} />
                <span>{f.label}</span>
                <span className="aq-trat-pill-badge">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Year Filters (Pills) */}
        <div className="aq-trat-years-scroll">
          {tratYearsData.map(y => {
            const isActive = selectedTratYear === y.year;
            return (
              <button
                key={y.year}
                onClick={() => {
                  setSelectedTratYear(y.year);
                  const currentYear = new Date().getFullYear().toString();
                  if (y.year === currentYear) {
                    const monthOrder = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
                    setSelectedTratMonth(monthOrder[new Date().getMonth()]);
                  } else {
                    setSelectedTratMonth('todos');
                  }
                }}
                className={`aq-trat-year-pill ${isActive ? 'active' : ''}`}
              >
                <span>{y.label}</span>
                <span className="aq-trat-year-badge">{y.count}</span>
              </button>
            );
          })}
        </div>

        {/* Month Filters (Pills) */}
        {tratMonthsData.length > 1 && (
          <div className="aq-trat-months-scroll animate-fade-in">
            {tratMonthsData.map(m => {
              const isActive = selectedTratMonth === m.month;
              return (
                <button
                  key={m.month}
                  onClick={() => setSelectedTratMonth(m.month)}
                  className={`aq-trat-month-pill ${isActive ? 'active' : ''}`}
                  style={{
                    '--month-color': m.color
                  }}
                  title={m.label}
                >
                  <span className="aq-trat-month-abbr">{m.abbr}</span>
                  <span className="aq-trat-month-badge">{m.count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Toolbar: Search + Counter */}
        <div className="aq-trat-toolbar">
          <div className="aq-trat-search-box">
            <Search size={18} className="aq-trat-search-icon" />
            <input 
              type="text" 
              placeholder="Buscar por cliente, tipo, notas..." 
              value={tratamientosTabSearch} 
              onChange={(e) => setTratamientosTabSearch(e.target.value)} 
            />
            {tratamientosTabSearch && (
              <button 
                type="button"
                className="search-clear-btn"
                onClick={() => setTratamientosTabSearch('')}
                title="Limpiar búsqueda"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="aq-trat-metrics-text">
            {filteredTratamientos.length === 1 
              ? 'Mostrando 1 tratamiento' 
              : `Mostrando ${filteredTratamientos.length} tratamientos`}
          </div>
        </div>

        {/* Grid or Empty / Loading State */}
        {loadingTratTab ? (
          <div className="aq-trat-loading-state">
            <div className="aq-spinner" />
            <p>Cargando tratamientos...</p>
          </div>
        ) : filteredTratamientos.length === 0 ? (
          <div className="aq-trat-empty-state">
            <Wind size={40} className="aq-trat-empty-icon" />
            <h3>No se encontraron tratamientos</h3>
            <p>
              {selectedTratMonth !== 'todos'
                ? `No hay tratamientos registrados en ${selectedTratMonth}${selectedTratYear !== 'todos' ? ` de ${selectedTratYear}` : ''}.`
                : 'No hay registros que coincidan con los filtros o la búsqueda seleccionada.'}
            </p>
            {selectedTratMonth !== 'todos' && (
              <button 
                className="aq-trat-reset-btn"
                style={{ marginBottom: '8px' }}
                onClick={() => setSelectedTratMonth('todos')}
              >
                Ver todos los meses {selectedTratYear !== 'todos' ? `de ${selectedTratYear}` : ''}
              </button>
            )}
            {(selectedFiltroTrat || (selectedTratYear !== 'todos' && selectedTratMonth === 'todos') || tratamientosTabSearch) && (
              <button 
                className="aq-trat-reset-btn"
                style={{ opacity: 0.8 }}
                onClick={() => {
                  setSelectedFiltroTrat(null);
                  setSelectedTratYear('todos');
                  setSelectedTratMonth('todos');
                  setTratamientosTabSearch('');
                }}
              >
                Restablecer todos los filtros
              </button>
            )}
          </div>
        ) : (
          <div className="aq-trat-cards-grid">
            {filteredTratamientos.map(item => renderTratamientoCard(item))}
          </div>
        )}
          </>
        )}
      </div>
    );
  };

  const TORRES_MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  const TORRES_PARAMS = [
    { key: 'ph', label: 'pH', unit: '', color: '#3b82f6' },
    { key: 'temp', label: 'Temp', unit: '°C', color: '#f59e0b' },
    { key: 'conductividad', label: 'Cond.', unit: 'mS', color: '#8b5cf6' },
    { key: 'turbidez', label: 'Turbidez', unit: 'NTU', color: '#06b6d4' },
    { key: 'hierro', label: 'Hierro', unit: 'mg/L', color: '#ef4444' },
    { key: 'f_8583_kit', label: 'F-8583', unit: '', color: '#10b981' },
    { key: 'f_8580_total', label: 'F-8580', unit: '', color: '#f43f5e' },
  ];

  const torresChartData = useMemo(() => {
    return TORRES_MONTHS.map((label, idx) => {
      const item = torresData[idx];
      const entry = { label, monthIdx: idx };
      TORRES_PARAMS.forEach(p => {
        entry[p.key] = item && item[p.key] ? parseFloat(item[p.key]) || null : null;
      });
      return entry;
    });
  }, [torresData]);

  const GARRAFA_FIELDS = [
    { key: 'mat_f_8583', label: 'F-8583' },
    { key: 'mat_f_8580', label: 'F-8580' },
    { key: 'mat_f_8481', label: 'Ferrocid 8441' },
    { key: 'mat_a_4170', label: 'A-4170' },
    { key: 'mat_a_645', label: 'A-645' },
    { key: 'mat_a_645d', label: 'A-645D' },
  ];

  const renderTorresTab = () => {
    const currentItem = torresData[selectedTorreMonth];
    const currentCleaning = torresCleanings[selectedTorreMonth];

    const isCorrectivaCleaning = (c) => {
      if (!c) return false;
      const motivo = (c.motivo || '').toLowerCase();
      const text = (c.text || '').toLowerCase();
      return (
        motivo.includes('recuent') ||
        motivo.includes('alto') ||
        motivo.includes('correctiv') ||
        motivo.includes('choque') ||
        text.includes('recuent') ||
        text.includes('aerobio') ||
        text.includes('legionella') ||
        text.includes('choque') ||
        text.includes('correctiv')
      );
    };

    // Cleaning entries list for tracker
    const cleaningEntries = [];
    torresCleanings.forEach((c, idx) => {
      if (c) {
        cleaningEntries.push({ ...c, monthIdx: idx });
      }
    });

    const cleaningList = (torresAllCleanings && torresAllCleanings.length > 0) ? torresAllCleanings : cleaningEntries;
    const reglamentarias = cleaningList.filter(c => !isCorrectivaCleaning(c));
    const correctivas = cleaningList.filter(c => isCorrectivaCleaning(c));

    const formatCleaningDate = (fechaStr) => {
      if (!fechaStr) return '';
      let d = fechaStr;
      if (d.includes('T')) d = d.split('T')[0];
      if (d.includes('-')) {
        const parts = d.split('-');
        return `${parts[2]}/${parts[1]}`;
      }
      if (d.includes('/')) {
        const parts = d.split('/');
        return `${parts[0]}/${parts[1]}`;
      }
      return d;
    };

    // Parse date parts
    let dayPart = '', timePart = '';
    if (currentItem && currentItem.fecha) {
      let dp = currentItem.fecha;
      if (dp.includes('T')) dp = dp.split('T')[0];
      dayPart = dp.includes('-') ? dp.split('-')[2] : dp.split('/')[0];
      timePart = currentItem.hora ? currentItem.hora.substring(0, 5) : '';
    }

    // Collect garrafas for current month
    const garrafas = currentItem ? GARRAFA_FIELDS.filter(g => currentItem[g.key] && String(currentItem[g.key]).trim() !== '' && String(currentItem[g.key]).trim() !== '-').map(g => ({ ...g, value: currentItem[g.key] })) : [];

    const selectedParamDef = TORRES_PARAMS.find(p => p.key === selectedTorreParam) || TORRES_PARAMS[3];

    return (
      <div className="animate-fade-in" style={{paddingBottom: '40px'}}>
        {/* Header */}
        <div className="torres-new-top-bar">
          <h2 style={{margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 900}}>
            <Factory size={24} color="#1E9BE9"/> Torres
          </h2>
          <button className="btn-export-pdf" onClick={() => window.print()}>
            <Download size={16}/> PDF
          </button>
        </div>

        {/* Client Tabs */}
        <div className="torres-client-bar">
          {torresClients.length === 0 ? (
            <div style={{color: 'var(--text-muted)'}}>No hay clientes con muestras de Torre.</div>
          ) : (
            torresClients.map(c => (
              <button 
                key={c.id}
                onClick={() => setSelectedTorreClient(c.id)}
                className={`torres-client-pill ${selectedTorreClient === c.id ? 'active' : ''}`}
              >
                {selectedTorreClient === c.id ? <CheckCircle2 size={16} /> : <div className="circle-empty-sm" />}
                {c.name}
              </button>
            ))
          )}
        </div>

        {/* Year Pills */}
        <div className="torres-year-bar">
          {[2024, 2025, 2026, 2027].map(y => (
            <button
              key={y}
              className={`torres-year-pill ${selectedTorreYear === String(y) ? 'active' : ''}`}
              onClick={() => setSelectedTorreYear(String(y))}
            >
              {y}
            </button>
          ))}
        </div>

        {/* Annual Cleanings Tracker Bar */}
        <div className="torres-cleaning-tracker-bar">
          <div className="torres-tracker-header">
            <div className="torres-tracker-left">
              <span className="torres-tracker-icon">🧹</span>
              <div>
                <span className="torres-tracker-title">
                  Limpiezas de Torre {selectedTorreYear} (RD 487/2022)
                </span>
                <span className="torres-tracker-count">
                  <strong>{reglamentarias.length}</strong> de 2 semestrales reglamentarias
                  {correctivas.length > 0 && (
                    <span className="torres-tracker-correctivas-note">
                      {' '}(+{correctivas.length} {correctivas.length === 1 ? 'medida correctora por recuento' : 'medidas correctoras'})
                    </span>
                  )}
                </span>
              </div>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
              <span className={`torres-tracker-status-badge ${reglamentarias.length >= 2 ? 'complete' : reglamentarias.length === 1 ? 'progress' : 'pending'}`}>
                {reglamentarias.length >= 2 ? '2/2 Reglamentarias ✅' : reglamentarias.length === 1 ? '1/2 Reglamentaria (1 pendiente)' : '0/2 Reglamentarias (Pendientes)'}
              </span>
              {correctivas.length > 0 && (
                <span className="torres-tracker-status-badge correctiva">
                  ⚠️ {correctivas.length} {correctivas.length === 1 ? 'Choque / Recuento' : 'Choques / Recuentos'}
                </span>
              )}
            </div>
          </div>

          <div className="torres-tracker-pills-row">
            {reglamentarias.map((c, i) => (
              <button
                key={`reg-${i}`}
                type="button"
                className={`torres-tracker-cleaning-pill ${c.monthIdx >= 0 && selectedTorreMonth === c.monthIdx ? 'active' : ''}`}
                onClick={() => c.monthIdx >= 0 && setSelectedTorreMonth(c.monthIdx)}
                title="Ver mes de esta limpieza reglamentaria"
              >
                <span className="tracker-pill-num">{i + 1}ª Semestral:</span>
                <span className="tracker-pill-badge">
                  🧹 {c.monthIdx >= 0 ? TORRES_MONTHS[c.monthIdx] : ''} {c.fecha ? `(${formatCleaningDate(c.fecha)})` : ''}
                </span>
                {c.text && <span className="tracker-pill-detail" title={c.text}>· {c.text}</span>}
              </button>
            ))}
            {Array.from({ length: Math.max(0, 2 - reglamentarias.length) }).map((_, i) => (
              <div key={`pend-${i}`} className="torres-tracker-cleaning-pill pending">
                <span className="tracker-pill-num">{reglamentarias.length + i + 1}ª Semestral:</span>
                <span className="tracker-pill-pending-tag">Pendiente</span>
              </div>
            ))}
            {correctivas.map((c, i) => (
              <button
                key={`corr-${i}`}
                type="button"
                className={`torres-tracker-cleaning-pill correctiva ${c.monthIdx >= 0 && selectedTorreMonth === c.monthIdx ? 'active' : ''}`}
                onClick={() => c.monthIdx >= 0 && setSelectedTorreMonth(c.monthIdx)}
                title="Ver mes de esta medida correctora / recuento"
              >
                <span className="tracker-pill-num">⚠️ Correctora:</span>
                <span className="tracker-pill-badge">
                  🧹 {c.monthIdx >= 0 ? TORRES_MONTHS[c.monthIdx] : ''} {c.fecha ? `(${formatCleaningDate(c.fecha)})` : ''}
                </span>
                {c.text && <span className="tracker-pill-detail" title={c.text}>· {c.text}</span>}
              </button>
            ))}
          </div>
        </div>

        {loadingTorres ? (
          <div style={{textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)'}}>
            <div className="torres-loading-spinner" />
            <p style={{marginTop: '12px', fontWeight: 600}}>Cargando datos...</p>
          </div>
        ) : (
          <>
            {/* Month Pills Bar */}
            <div className="torres-month-bar">
              {TORRES_MONTHS.map((m, idx) => {
                const hasData = torresData[idx] !== null;
                const cleaning = torresCleanings[idx];
                const isSelected = selectedTorreMonth === idx;

                return (
                  <button
                    key={m}
                    className={`torres-month-pill ${isSelected ? 'active' : ''} ${hasData ? 'has-data' : ''} ${cleaning ? 'has-cleaning' : ''}`}
                    onClick={() => setSelectedTorreMonth(idx)}
                    title={cleaning ? `🧹 Limpieza de Torre: ${cleaning.text}` : undefined}
                  >
                    {cleaning && (
                      <span className="torres-month-cleaning-icon" title={cleaning.text}>
                        🧹
                      </span>
                    )}
                    <span className="torres-month-name-text">{m}</span>
                    {hasData && !cleaning && <span className="torres-month-dot" />}
                    {cleaning && <span className="torres-month-cleaning-dot" />}
                  </button>
                );
              })}
            </div>

            {/* Content for selected month */}
            {!currentItem ? (
              <div className="torres-empty-state">
                <Factory size={48} color="var(--text-faint)" strokeWidth={1.5} />
                <p className="torres-empty-title">Sin datos para {TORRES_MONTHS[selectedTorreMonth]}</p>
                <p className="torres-empty-subtitle">No hay muestra registrada en este mes. Pulsa el botón para añadir una.</p>
                <button 
                  className="torres-add-btn"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-universal-form', {detail: {type: 'muestra'}}))}
                >
                  <Plus size={18}/> Añadir Muestra
                </button>
              </div>
            ) : (
              <>
                {/* Header Card: Recogida */}
                <div className="torres-header-card">
                  <div className="torres-header-info">
                    <div className="torres-header-top-line">
                      <span className="torres-header-label">
                        <Calendar size={15}/> Recogida de muestra
                      </span>
                      {currentItem.cod_envase && (
                        <span className="torres-envase-badge">Envase {currentItem.cod_envase}</span>
                      )}
                      {currentCleaning && (
                        <span className={`torres-cleaning-header-badge ${isCorrectivaCleaning(currentCleaning) ? 'correctiva' : ''}`}>
                          {isCorrectivaCleaning(currentCleaning) ? '⚠️ Medida Correctora (Recuento)' : '🧹 Limpieza Semestral'}
                        </span>
                      )}
                    </div>
                    <div className="torres-header-date">
                      Día {dayPart} {timePart ? `· ${timePart}` : ''}
                    </div>
                  </div>
                  <div className="torres-header-actions admin-only">
                    <button 
                      className="torres-action-btn edit"
                      onClick={() => window.dispatchEvent(new CustomEvent('edit-record', {detail: {...currentItem, editType: 'muestra'}}))}
                      title="Editar"
                    >
                      <Edit3 size={16}/>
                    </button>
                    <button 
                      className="torres-action-btn delete"
                      onClick={async () => {
                        if(window.confirm("¿Borrar esta muestra?")) {
                          await supabase.from('aquapp_muestras').delete().eq('id', currentItem.id);
                          window.dispatchEvent(new CustomEvent('aquapp-refresh-data'));
                        }
                      }}
                      title="Eliminar"
                    >
                      <Trash2 size={16}/>
                    </button>
                  </div>
                </div>

                {/* KPI Cards */}
                <div className="torres-kpi-grid">
                  {TORRES_PARAMS.map(p => {
                    const val = currentItem[p.key];
                    const isSelected = selectedTorreParam === p.key;
                    return (
                      <div 
                        key={p.key} 
                        className={`torres-kpi-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => setSelectedTorreParam(p.key)}
                        style={isSelected ? { borderColor: p.color, boxShadow: `0 0 0 2px ${p.color}22` } : {}}
                      >
                        <div className="torres-kpi-header">
                          <span className="torres-kpi-label">{p.label}</span>
                          <span className="torres-kpi-month">{TORRES_MONTHS[selectedTorreMonth]}</span>
                        </div>
                        <div className="torres-kpi-value" style={{color: val ? p.color : 'var(--text-faint)'}}>
                          {val || '—'}
                        </div>
                        {p.unit && val && <span className="torres-kpi-unit">{p.unit}</span>}
                      </div>
                    );
                  })}
                </div>

                {/* Garrafas & Notes Row */}
                <div className="torres-info-row">
                  {/* Entregas de garrafas */}
                  <div className="torres-info-card">
                    <h4 className="torres-info-card-title">
                      <Box size={16} color="#be185d"/> Entregas de garrafas
                    </h4>
                    {garrafas.length === 0 ? (
                      <p className="torres-info-empty">Sin entregas este mes</p>
                    ) : (
                      <div className="torres-garrafas-list">
                        {garrafas.map(g => (
                          <span key={g.key} className="torres-garrafa-tag">
                            📦 {g.label} · {g.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notas y Mantenimiento */}
                  <div className="torres-info-card">
                    <h4 className="torres-info-card-title">
                      <BookOpen size={16} color="#8b5cf6"/> Notas y mantenimiento
                    </h4>
                    <div className="torres-notes-content">
                      {currentCleaning && (
                        <span className={`torres-limpieza-badge ${isCorrectivaCleaning(currentCleaning) ? 'correctiva' : ''}`}>
                          {isCorrectivaCleaning(currentCleaning) ? '⚠️ Medida Correctora / Recuento' : '🧹 Limpieza de Torre'}: {currentCleaning.text} {currentCleaning.fecha ? `(${formatCleaningDate(currentCleaning.fecha)})` : ''}
                        </span>
                      )}
                      {currentItem.limpieza && (!currentCleaning || currentItem.limpieza.trim() !== currentCleaning.text.trim()) && (
                        <span className="torres-limpieza-badge" style={{background: 'rgba(30,155,233,0.1)', color: '#0284c7'}}>
                          📝 Anotación en muestra: {currentItem.limpieza}
                        </span>
                      )}
                      {currentItem.descripcion && (
                        <p className="torres-nota-text">{currentItem.descripcion}</p>
                      )}
                      {!currentCleaning && !currentItem.limpieza && !currentItem.descripcion && (
                        <p className="torres-info-empty">Sin notas ni mantenimiento</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Evolution Chart */}
                <div className="torres-chart-card">
                  <div className="torres-chart-header">
                    <h3 className="torres-chart-title">
                      Evolución · {selectedParamDef.label}
                    </h3>
                    <div className="torres-param-chips">
                      {TORRES_PARAMS.map(p => (
                        <button
                          key={p.key}
                          className={`torres-param-chip ${selectedTorreParam === p.key ? 'active' : ''}`}
                          style={selectedTorreParam === p.key ? { background: p.color, borderColor: p.color, color: '#fff' } : {}}
                          onClick={() => setSelectedTorreParam(p.key)}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{width: '100%', height: '220px'}}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={torresChartData} margin={{top: 15, right: 20, left: 10, bottom: 5}}>
                        <CartesianGrid strokeDasharray="3 6" stroke="var(--border)" vertical={false} />
                        <XAxis 
                          dataKey="label" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fill: 'var(--text-muted)', fontSize: 11, fontWeight: 700}}
                        />
                        <YAxis hide={true} domain={['dataMin - 1', 'dataMax + 1']} />
                        <RechartsTooltip 
                          contentStyle={{
                            backgroundColor: 'var(--bg-card)', 
                            color: 'var(--text-main)', 
                            borderRadius: '12px', 
                            border: '1px solid var(--border)', 
                            boxShadow: 'var(--shadow-md)',
                            fontSize: '0.85rem'
                          }}
                          formatter={(value) => [value !== null && value !== undefined ? value : '—', selectedParamDef.label]}
                        />
                        <Line 
                          type="monotone" 
                          dataKey={selectedTorreParam} 
                          stroke={selectedParamDef.color}
                          strokeWidth={2.5}
                          dot={(props) => {
                            const { cx, cy, index, value } = props;
                            if (value === null || value === undefined) return null;
                            const isActive = index === selectedTorreMonth;
                            return (
                              <circle 
                                key={index}
                                cx={cx} 
                                cy={cy} 
                                r={isActive ? 7 : 4} 
                                fill={isActive ? selectedParamDef.color : '#fff'}
                                stroke={selectedParamDef.color}
                                strokeWidth={isActive ? 3 : 2}
                                style={{filter: isActive ? `drop-shadow(0 2px 4px ${selectedParamDef.color}66)` : 'none'}}
                              />
                            );
                          }}
                          connectNulls={true}
                          activeDot={{r: 6, strokeWidth: 2}}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    );
  };

  const handleOpenTratamientoList = async (tipoLabel, tipoValue) => {
    setSelectedTratamientoType(tipoLabel);
    setCurrentView('tratamiento_list');
    setLoadingDashboard(true);
    
    // Asumimos que tipoValue coincide con el valor guardado en Supabase (ej: 'Hipercloracion', 'Choque', 'LimpTorres')
    let query = supabase.from('aquapp_tratamientos').select('*');
    if (tipoValue) {
      query = query.eq('tipo_tratamiento', tipoValue);
     } else if (tipoLabel === 'Control Plagas') {
       // Plagas están en tabla separada, cargar desde aquapp_plagas
       const { data: plagasData } = await supabase.from('aquapp_plagas').select('*').order('fecha', { ascending: false });
       
       const groupedPlagas = [];
       if (plagasData) {
         plagasData.forEach(item => {
           let year = "Desconocido";
           let month = "Desconocido";
           if (item.fecha && item.fecha.includes('/')) {
             const parts = item.fecha.split('/');
             year = parts[2];
             const monthIndex = parseInt(parts[1], 10) - 1;
             const mNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
             month = mNames[monthIndex] || "Desconocido";
           }
           let yearObj = groupedPlagas.find(y => y.year === year);
           if (!yearObj) { yearObj = { year, total: 0, months: [] }; groupedPlagas.push(yearObj); }
           let monthObj = yearObj.months.find(m => m.month === month);
           if (!monthObj) { monthObj = { month, items: [] }; yearObj.months.push(monthObj); }
           monthObj.items.push(item);
           yearObj.total++;
         });
       }
       setTratamientosList(groupedPlagas);
       setLoadingDashboard(false);
       return;
    }
    
    const { data } = await query.order('fecha', { ascending: false });
    
    // Group by Year -> Month
    const grouped = [];
    if (data) {
      data.forEach(item => {
        // item.fecha es "21/07/2026"
        let year = "Desconocido";
        let month = "Desconocido";
        if (item.fecha && item.fecha.includes('/')) {
          const parts = item.fecha.split('/');
          year = parts[2];
          const monthIndex = parseInt(parts[1], 10) - 1;
          const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
          month = monthNames[monthIndex] || "Desconocido";
        }

        let yearObj = grouped.find(y => y.year === year);
        if (!yearObj) {
          yearObj = { year, total: 0, months: [] };
          grouped.push(yearObj);
        }
        
        let monthObj = yearObj.months.find(m => m.month === month);
        if (!monthObj) {
          monthObj = { month, items: [] };
          yearObj.months.push(monthObj);
        }
        
        monthObj.items.push(item);
        yearObj.total++;
      });
    }

    setTratamientosList(grouped);
    setLoadingDashboard(false);
  };

  const renderTratamientoList = () => {
    // Filtrar por búsqueda si es necesario
    return (
      <div className="animate-fade-in" style={{paddingBottom: '40px'}}>
        <div className="view-header" style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
          <button className="icon-btn" style={{background: 'var(--bg-card)', padding: '8px 16px', borderRadius: '24px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid var(--border)', fontWeight: 'bold'}} onClick={() => setCurrentView('historial')}>
            <ChevronDown style={{ transform: 'rotate(90deg)' }} size={18} /> Volver
          </button>
          <h2 style={{margin: 0, fontSize: '1.2rem'}}>{selectedTratamientoType}</h2>
        </div>

        <div className="search-box" style={{marginBottom: '16px'}}>
          <Search size={20} color="#64748b" />
          <input 
            type="text" 
            placeholder="Buscar cliente..." 
            value={tratamientosSearch}
            onChange={(e) => setTratamientosSearch(e.target.value)}
          />
          {tratamientosSearch && (
            <button 
              type="button"
              className="search-clear-btn"
              onClick={() => setTratamientosSearch('')}
              title="Limpiar búsqueda"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <button 
          style={{width: '100%', background: '#f43f5e', color: 'white', border: 'none', padding: '16px', borderRadius: '12px', fontWeight: 'bold', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '24px', cursor: 'pointer'}}
          onClick={() => {
            let tipoVal = 'Hipercloracion';
            if (selectedTratamientoType === 'Choques Térmicos') tipoVal = 'Choque';
            if (selectedTratamientoType === 'Limpieza de Torres') tipoVal = 'LimpTorres';
            
            window.dispatchEvent(new CustomEvent('open-universal-form', { 
              detail: { type: 'muestra', mode: 'tratamiento', tipoTratamiento: tipoVal } 
            }));
          }}
        >
          <PlusCircle size={22} /> NUEVO TRATAMIENTO
        </button>

        {loadingDashboard ? (
          <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>Cargando datos...</div>
        ) : tratamientosList.length === 0 ? (
          <div style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>No hay tratamientos de este tipo registrados.</div>
        ) : (
          <div className="accordion-list">
            {tratamientosList.map(yGroup => {
              const yId = `year-${yGroup.year}`;
              const isYearExpanded = expandedYears[yId];

              return (
                <div key={yGroup.year} className="accordion-item" style={{background: 'var(--bg-card)', borderRadius: '16px', overflow: 'hidden', border: 'none', boxShadow: 'var(--shadow-sm)'}}>
                  <div className="accordion-header" onClick={() => toggleYear(yId)} style={{background: 'var(--bg-card-hover)', padding: '16px'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                      <Calendar size={20} color="#6366f1" />
                      <h3 style={{margin: 0, fontSize: '1.1rem'}}>{yGroup.year}</h3>
                      <span style={{background: '#fee2e2', color: '#e11d48', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 'bold'}}>{yGroup.total} tratamientos</span>
                    </div>
                    {isYearExpanded ? <ChevronUp size={20} color="#94a3b8" /> : <ChevronDown size={20} color="#94a3b8" />}
                  </div>

                  {isYearExpanded && (
                    <div style={{padding: '0 16px 16px 16px'}}>
                      {yGroup.months.map(mGroup => {
                        const mId = `month-${yGroup.year}-${mGroup.month}`;
                        const isMonthExpanded = expandedMonths[mId];

                        return (
                          <div key={mGroup.month} style={{marginTop: '16px'}}>
                            <div 
                              onClick={() => toggleMonth(mId)}
                              style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', paddingBottom: '8px', borderBottom: '1px solid var(--border-light)'}}
                            >
                              <div style={{display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold'}}>
                                <Folder fill={getMonthColor(mGroup.month)} color={getMonthColor(mGroup.month)} size={18} /> <span style={{color: 'var(--text-main)'}}>{mGroup.month}</span> <span style={{background: 'var(--bg-main)', color: 'var(--text-muted)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem'}}>{mGroup.items.length}</span>
                              </div>
                              {isMonthExpanded ? <ChevronUp size={16} color="#94a3b8" /> : <ChevronDown size={16} color="#94a3b8" />}
                            </div>

                            {isMonthExpanded && (
                              <div style={{marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px'}}>
                                {mGroup.items.filter(i => (i.cliente_nombre||'').toLowerCase().includes(tratamientosSearch.toLowerCase())).map(item => (
                                  <div key={item.id} style={{border: '1px solid var(--border)', borderRadius: '16px', padding: '16px', position: 'relative', overflow: 'hidden', background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)'}}>
                                    {/* Borde izquierdo decorativo */}
                                    <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: '6px', background: '#8b5cf6'}}></div>
                                    
                                    <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px'}}>
                                      <div style={{width: '20px', height: '20px', borderRadius: '50%', background: '#8b5cf6'}}></div>
                                      <h4 style={{margin: 0, fontSize: '1.2rem', color: 'var(--text-main)', fontWeight: '800'}}>{item.cliente_nombre || 'Cliente Desconocido'}</h4>
                                    </div>
                                    
                                    <div style={{display: 'flex', gap: '16px', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px', fontWeight: '600'}}>
                                      <span style={{display: 'flex', alignItems: 'center', gap: '4px'}}><Clock size={14}/> {item.hora}</span>
                                      <span>•</span>
                                      <span style={{display: 'flex', alignItems: 'center', gap: '4px'}}><Calendar size={14}/> {item.fecha ? item.fecha.split('T')[0] : '-'}</span>
                                    </div>
                                    
                                    <div style={{display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap'}}>
                                      <span style={{background: getTratamientoStyle(item.tipo_tratamiento).bg, color: getTratamientoStyle(item.tipo_tratamiento).color, padding: '6px 12px', borderRadius: '12px', fontSize: '0.85rem', fontWeight: '700'}}>{item.tipo_tratamiento}</span>
                                      <span style={{background: getMotivoStyle(item.motivo).bg, color: getMotivoStyle(item.motivo).color, padding: '6px 12px', borderRadius: '12px', fontSize: '0.85rem', fontWeight: '700'}}>{item.motivo}</span>
                                    </div>

                                    <div className="admin-only" style={{display: 'flex', gap: '12px'}}>
                                      <button style={{flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', padding: '10px', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer'}} onClick={(e) => {
                                        e.stopPropagation();
                                        window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'tratamiento' } }));
                                      }}>
                                        <Edit3 size={16}/> Editar
                                      </button>
                                      <button style={{flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', background: 'var(--color-error-light)', color: 'var(--color-error)', border: '1px solid #fecaca', padding: '10px', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer'}} onClick={(e) => { 
                                        e.stopPropagation(); 
                                        handleDeleteTratamiento(item.id); 
                                      }}>
                                        <Trash2 size={16}/> Borrar
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderDashboard = () => {
    return (
      <div className="animate-fade-in" style={{paddingBottom: '40px'}}>
        <div className="view-header"><h2>Acciones Rápidas</h2></div>
        <div className="dashboard-grid" style={{marginBottom: '32px'}}>
           <div className="action-card" style={{borderColor: '#a855f7', cursor: 'pointer'}} onClick={() => handleOpenTratamientoList('Hipercloraciones', 'Hipercloracion')}><div className="icon-wrapper" style={{background:'#a855f715'}}><Droplet size={28} color="#a855f7"/></div><h3>Hipercloraciones</h3></div>
           <div className="action-card" style={{borderColor: 'var(--border)', cursor: 'pointer'}} onClick={() => handleOpenTratamientoList('Choques Térmicos', 'Choque')}><div className="icon-wrapper" style={{background:'#ec489915'}}><Thermometer size={28} color="#ec4899"/></div><h3>Choques Térmicos</h3></div>
           <div className="action-card" style={{borderColor: '#3b82f6', cursor: 'pointer'}} onClick={() => handleOpenTratamientoList('Limpieza de Torres', 'LimpTorres')}><div className="icon-wrapper" style={{background:'#3b82f615'}}><Wind size={28} color="#3b82f6"/></div><h3>Limp. Torres</h3></div>
           <div className="action-card" style={{borderColor: '#22c55e', cursor: 'pointer'}} onClick={() => handleOpenTratamientoList('Control de Plagas', null)}><div className="icon-wrapper" style={{background:'#22c55e15'}}><Bug size={28} color="#22c55e"/></div><h3>Control Plagas</h3></div>
        </div>

        <div className="view-header"><h2>Últimos Tratamientos</h2></div>
        
        {loadingDashboard ? (
          <div style={{textAlign: 'center', padding: '20px', color: 'var(--text-muted)'}}>Cargando dashboard...</div>
        ) : recentTratamientos.length === 0 ? (
          <div style={{textAlign: 'center', padding: '20px', color: 'var(--text-muted)'}}>Aún no hay tratamientos registrados.</div>
        ) : (
          <div className="aq-trat-cards-grid" style={{marginBottom: '24px'}}>
            {recentTratamientos.map(item => renderTratamientoCard(item))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="aquapp-container">
      <div className="aq-content">
        {currentView === 'historial' && activeTab === 'historial' && renderHistorial()}
        {currentView === 'historial' && activeTab === 'torres' && renderTorresTab()}
        {currentView === 'historial' && activeTab === 'tratamientos' && renderTratamientosTab()}
        {currentView === 'client_detail' && renderClientDetail()}
        {currentView === 'tratamiento_list' && renderTratamientoList()}
      </div>

      {/* Modal Detalle de Pastilla del Calendario Anual */}
      {selectedCalTratModal && (() => {
        const { item, isPendingRenewal, isOverdue, targetYear } = selectedCalTratModal;
        const theme = getTratamientoTheme(item.tipo_tratamiento);
        const IconComponent = theme.icon;
        const { antes, despues, cleanNotas, companero, isCompanero } = parseTratamientoFotos(item);
        const motStyle = getMotivoStyle(item.motivo, companero);
        const displayDate = formatDisplayDate(item.fecha);
        const displayTime = item.hora ? item.hora.substring(0, 5) : '-';
        const prevYearLabel = getRecordYear(item.fecha);
        const prevMonthIdx = getRecordMonthIndex(item.fecha);
        const prevMonthLabel = prevMonthIdx >= 0 ? MONTH_NAMES_FULL[prevMonthIdx] : '';

        return (
          <div
            className="aq-cal-modal-overlay animate-fade-in"
            onClick={closeCalTratModal}
          >
            <div className="aq-cal-modal-card" onClick={(e) => e.stopPropagation()}>
              {isPendingRenewal && (
                <div className={`aq-cal-modal-pending-bar ${isOverdue ? 'overdue' : ''}`}>
                  <AlertTriangle size={15} />
                  <span>
                    {isOverdue
                      ? <>Sin hacer todavía en <strong>{targetYear}</strong> · Último: <strong>{prevMonthLabel} {prevYearLabel}</strong></>
                      : <>Referencia de <strong>{prevYearLabel}</strong> · Pendiente de renovar en <strong>{targetYear}</strong></>}
                  </span>
                </div>
              )}

              {!isPendingRenewal && isCompanero && (
                <div className="aq-cal-modal-companero-bar">
                  <UserCheck size={15} />
                  <span>
                    Realizado por compañero: <strong>{companero || 'Otro técnico'}</strong> · Solo constancia
                  </span>
                </div>
              )}

              <div className="aq-trat-card-veil" style={{ background: theme.veil, borderBottomColor: theme.border }}>
                <div className="aq-trat-veil-top">
                  <div className="aq-trat-client-row">
                    <div className="aq-trat-dot" style={{ backgroundColor: theme.color }} />
                    <h4 className="aq-trat-client-name" style={{ whiteSpace: 'normal' }}>
                      {item.cliente_nombre || 'Cliente Desconocido'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    className="aq-cal-modal-close"
                    onClick={closeCalTratModal}
                    title="Cerrar"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="aq-trat-badges-group">
                  {item._offline && (
                    <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      📱 Guardado en móvil
                    </span>
                  )}
                  <span
                    className="aq-trat-badge-tipo"
                    style={{
                      backgroundColor: theme.bgBadge,
                      color: theme.badgeText,
                      borderColor: theme.border
                    }}
                  >
                    <IconComponent size={12} style={{ marginRight: '4px' }} />
                    {theme.label}
                  </span>
                  <span
                    className="aq-trat-badge-motivo"
                    style={{
                      backgroundColor: motStyle.bg,
                      color: motStyle.color
                    }}
                  >
                    {motStyle.label}
                  </span>
                </div>
              </div>

              <div className="aq-trat-card-body">
                <div className="aq-trat-meta-chips">
                  <span className="aq-trat-chip">
                    <Calendar size={13} />
                    <span>{isPendingRenewal ? `Último: ${displayDate}` : displayDate}</span>
                  </span>
                  {displayTime !== '-' && (
                    <span className="aq-trat-chip">
                      <Clock size={13} />
                      <span>{displayTime}</span>
                    </span>
                  )}
                  {item.muestra_recogida && (
                    <span className="aq-trat-chip muestra-tag">
                      <FlaskConical size={13} />
                      <span>Muestra tomada</span>
                    </span>
                  )}
                </div>

                {cleanNotas && cleanNotas.trim() !== '' && cleanNotas.toLowerCase() !== 'null' && (
                  <div className="aq-trat-notes-box">
                    <strong>Notas:</strong> {cleanNotas}
                  </div>
                )}

                {(antes || despues) && (
                  <div className="aq-trat-photos-grid">
                    {antes && (
                      <div
                        className="aq-trat-photo-item"
                        onClick={() => setZoomedImage({ url: antes, title: `Foto ANTES · ${item.cliente_nombre || 'Limpieza'}` })}
                        title="Pulsar para ampliar foto Antes"
                      >
                        <span className="aq-photo-badge before">ANTES</span>
                        <img src={antes} alt="Foto Antes" loading="lazy" />
                      </div>
                    )}
                    {despues && (
                      <div
                        className="aq-trat-photo-item"
                        onClick={() => setZoomedImage({ url: despues, title: `Foto DESPUÉS · ${item.cliente_nombre || 'Limpieza'}` })}
                        title="Pulsar para ampliar foto Después"
                      >
                        <span className="aq-photo-badge after">DESPUÉS</span>
                        <img src={despues} alt="Foto Después" loading="lazy" />
                      </div>
                    )}
                  </div>
                )}

                {showCompaneroForm ? (
                  <div className="aq-cal-comp-form animate-fade-in">
                    <div className="aq-cal-comp-field">
                      <label>Nombre del compañero *</label>
                      <input
                        type="text"
                        placeholder="Ej: Carlos, Juan..."
                        value={companeroForm.nombre}
                        onChange={(e) => setCompaneroForm(prev => ({ ...prev, nombre: e.target.value }))}
                        autoFocus
                      />
                      {knownCompaneros.length > 0 && (
                        <div className="aq-cal-comp-chips">
                          {knownCompaneros.map(name => (
                            <button
                              key={name}
                              type="button"
                              className={`aq-cal-comp-chip ${companeroForm.nombre.trim().toLowerCase() === name.toLowerCase() ? 'active' : ''}`}
                              onClick={() => setCompaneroForm(prev => ({ ...prev, nombre: name }))}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="aq-cal-comp-row">
                      <div className="aq-cal-comp-field">
                        <label>Fecha aproximada</label>
                        <input
                          type="date"
                          value={companeroForm.fecha}
                          onChange={(e) => setCompaneroForm(prev => ({ ...prev, fecha: e.target.value }))}
                        />
                      </div>
                      <div className="aq-cal-comp-field">
                        <label>Tratamiento</label>
                        <select
                          value={companeroForm.tipo}
                          onChange={(e) => setCompaneroForm(prev => ({ ...prev, tipo: e.target.value }))}
                        >
                          <option value="hipercloracion">Hipercloración</option>
                          <option value="choque_termico">Choque Térmico</option>
                          <option value="limpieza_deposito">Limp. Depósitos</option>
                        </select>
                      </div>
                    </div>

                    <div className="aq-cal-comp-field">
                      <label>Nota opcional</label>
                      <input
                        type="text"
                        placeholder="Ej: Comentado en oficina, sin incidencias..."
                        value={companeroForm.notas}
                        onChange={(e) => setCompaneroForm(prev => ({ ...prev, notas: e.target.value }))}
                      />
                    </div>

                    <div className="aq-cal-modal-actions" style={{ marginTop: '6px', paddingTop: '10px' }}>
                      <button
                        type="button"
                        className="aq-cal-modal-btn primary"
                        disabled={savingCompanero}
                        onClick={handleSaveCompaneroTratamiento}
                      >
                        <UserCheck size={15} />
                        <span>{savingCompanero ? 'Guardando...' : 'Guardar constancia'}</span>
                      </button>
                      <button
                        type="button"
                        className="aq-cal-modal-btn secondary"
                        disabled={savingCompanero}
                        onClick={() => setShowCompaneroForm(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="aq-cal-modal-actions">
                    {isPendingRenewal ? (
                      <>
                        <button
                          type="button"
                          className="aq-cal-modal-btn primary"
                          onClick={() => {
                            closeCalTratModal();
                            window.dispatchEvent(new CustomEvent('open-universal-form', {
                              detail: { type: 'muestra', mode: 'tratamiento' }
                            }));
                          }}
                        >
                          <PlusCircle size={15} />
                          <span>Registrar mío</span>
                        </button>
                        <button
                          type="button"
                          className="aq-cal-modal-btn companero"
                          onClick={() => openCompaneroForm(item, targetYear, false)}
                        >
                          <UserCheck size={15} />
                          <span>Hecho por compañero</span>
                        </button>
                        <button
                          type="button"
                          className="aq-cal-modal-link-dismiss"
                          onClick={() => handleDismissRenewal(item, targetYear)}
                        >
                          Solo omitir en {targetYear} sin apuntar
                        </button>
                      </>
                    ) : (
                      <>
                        {item.cliente_nombre && (
                          <button
                            type="button"
                            className="aq-cal-modal-btn secondary"
                            onClick={() => openMapsForClient(item.cliente_nombre)}
                          >
                            <Navigation size={15} />
                            <span>Cómo llegar</span>
                          </button>
                        )}
                        <div className="admin-only" style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
                          <button
                            type="button"
                            className="card-action-icon-btn edit"
                            title={isCompanero ? 'Editar constancia de compañero' : 'Editar Tratamiento'}
                            onClick={() => {
                              if (isCompanero) {
                                openCompaneroForm(item, targetYear, true);
                              } else {
                                closeCalTratModal();
                                window.dispatchEvent(new CustomEvent('edit-record', { detail: { ...item, editType: 'tratamiento' } }));
                              }
                            }}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="card-action-icon-btn delete"
                            title="Borrar Tratamiento"
                            onClick={async () => {
                              const deleted = await handleDeleteTratamiento(item.id);
                              if (deleted) closeCalTratModal();
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Visor de Fotos Ampliadas (Antes / Después) */}
      {zoomedImage && (
        <div 
          className="aq-zoom-modal-overlay animate-fade-in"
          onClick={() => setZoomedImage(null)}
        >
          <div className="aq-zoom-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="aq-zoom-header">
              <h4>{zoomedImage.title || 'Foto Ampliada'}</h4>
              <button 
                type="button" 
                className="aq-zoom-close-btn"
                onClick={() => setZoomedImage(null)}
                title="Cerrar foto"
              >
                <X size={20} />
              </button>
            </div>
            <div className="aq-zoom-body">
              <img src={zoomedImage.url} alt="Foto Ampliada" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Aquapp;
