import React, { useState, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { createPortal } from 'react-dom';
import { 
  BarChart2, Droplet, MapPin, Briefcase, Bug, Wind, FlaskConical,
  Calendar, TrendingUp, Filter, Search, Download, Users, Trophy,
  ChevronDown, ChevronUp, X, Clock, Zap, Euro, Car, CalendarCheck, Layers
} from 'lucide-react';
import { mockLocalidadStats } from '../data/mockAvisomap';
import { supabase } from '../lib/supabase';
import { mockWorkappData } from '../data/mockWorkapp';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, LabelList } from 'recharts';
import ClientTimelineSummary from '../components/ClientTimelineSummary';
import './Estadisticas.css';

const TASK_TYPE_COLORS = {
  'Visitas Semanales': '#6366f1',
  'Muestras': '#0ea5e9',
  'Mediciones': '#10b981',
  'Control de Plagas': '#f59e0b',
  'Hipercloración': '#a855f7',
  'Choque Térmico': '#f43f5e',
  'Limp. Torres': '#0284c7',
  'Limp. Depósitos': '#14b8a6',
  'Desinfección': '#8b5cf6',
  'Otros': '#64748b'
};

const TASK_MACRO_COLORS = {
  'Legionella': '#0ea5e9',
  'Control de Plagas y Desinfección': '#f59e0b',
  'Mediciones y Visitas Semanales': '#10b981',
  'Residuos y Mantenimiento': '#6366f1'
};

const getTaskMacroGroup = (taskName) => {
  const norm = String(taskName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  if (norm.startsWith('semana') || norm.includes('visita semanal') || norm.includes('medicion')) {
    return 'Mediciones y Visitas Semanales';
  }
  if (
    norm.includes('muestra') ||
    norm.includes('hiperclor') ||
    norm.includes('choque') ||
    norm.includes('torre') ||
    norm.includes('deposito') ||
    norm.includes('jacuzzi') ||
    norm.includes('piscina') ||
    norm.includes('legionella') ||
    norm.includes('bomba') ||
    norm.includes('entrega de producto')
  ) {
    return 'Legionella';
  }
  if (
    norm.includes('plaga') ||
    norm.includes('desratiz') ||
    norm.includes('desinsect') ||
    norm.includes('desinfec') ||
    norm.includes('raton') ||
    norm.includes('rata') ||
    norm.includes('roedor') ||
    norm.includes('hormig') ||
    norm.includes('avispa') ||
    norm.includes('pulga') ||
    norm.includes('cucaracha') ||
    norm.includes('chinche') ||
    norm.includes('mosca') ||
    norm.includes('mosquito') ||
    norm.includes('termita') ||
    norm.includes('carcoma') ||
    norm.includes('paloma') ||
    norm.includes('aviso')
  ) {
    return 'Control de Plagas y Desinfección';
  }
  return 'Residuos y Mantenimiento';
};

const parseJornadaDate = (fecha) => {
  if (!fecha) return null;
  if (typeof fecha !== 'string') return null;
  if (fecha.includes('-')) {
    const [y, m, d] = fecha.split('-');
    return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
  } else if (fecha.includes('/')) {
    const [d, m, y] = fecha.split('/');
    return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
  }
  return null;
};

const formatTime = (t) => {
  if (!t) return '0.0h';
  const str = String(t).trim();
  if (!str.includes(':')) {
    let num = parseFloat(str) || 0;
    return num.toFixed(1) + 'h';
  }
  const parts = str.split(':');
  let h = parseInt(parts[0], 10) || 0;
  let m = parseInt(parts[1], 10) || 0;
  let dec = h + (m / 60);
  return dec.toFixed(1) + 'h';
};

const parseTimeStr = (t) => {
  if (!t) return 0;
  const str = String(t).trim();
  if (!str.includes(':')) return parseFloat(str) || 0;
  const parts = str.split(':');
  let h = parseInt(parts[0], 10) || 0;
  let m = parseInt(parts[1], 10) || 0;
  return h + (m / 60);
};

const isSameDate = (d1, d2) => {
  if (!d1 || !d2) return false;
  if (d1 === d2) return true;
  const dt1 = parseJornadaDate(d1);
  const dt2 = parseJornadaDate(d2);
  if (!dt1 || !dt2) return false;
  return dt1.getFullYear() === dt2.getFullYear() &&
         dt1.getMonth() === dt2.getMonth() &&
         dt1.getDate() === dt2.getDate();
};

const parsePlagas = (plagas) => {
  let arr = [];
  if (Array.isArray(plagas)) {
    arr = plagas;
  } else if (typeof plagas === 'string') {
    try {
      const parsed = JSON.parse(plagas);
      arr = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      let cleaned = plagas;
      if (cleaned.startsWith('{') && cleaned.endsWith('}')) cleaned = cleaned.slice(1, -1);
      if (cleaned.startsWith('[') && cleaned.endsWith(']')) cleaned = cleaned.slice(1, -1);
      arr = cleaned.split(',');
    }
  }
  
  return arr.map(p => {
    if (typeof p !== 'string') return String(p);
    let cleaned = p.trim();
    while (cleaned.startsWith('[') && cleaned.endsWith(']')) {
      try {
        const inner = JSON.parse(cleaned);
        if (Array.isArray(inner)) cleaned = inner.join(' ');
        else cleaned = String(inner);
      } catch (e) {
        cleaned = cleaned.slice(1, -1);
      }
    }
    return cleaned.replace(/^[\[\]"'\\\s]+|[\[\]"'\\\s]+$/g, '').trim();
  }).filter(Boolean);
};

const Estadisticas = () => {
  const [activeSection, setActiveSection] = useState('aquapp');
  const [tableTooltip, setTableTooltip] = useState({ visible: false, x: 0, y: 0, text: '' });

  const sections = [
    { id: 'aquapp', label: 'Muestras y Trat.', icon: Droplet, color: '#0ea5e9' },
    { id: 'avisomap', label: 'Avisos Mapfre', icon: MapPin, color: '#10b981' },
    { id: 'workapp', label: 'Jornada', icon: Briefcase, color: '#8b5cf6' },
    { id: 'tareas', label: 'Tareas', icon: CalendarCheck, color: '#4f46e5' },
  ];

  // Aquapp State
  const [aquappMuestrasRaw, setAquappMuestrasRaw] = useState([]);
  const [aquappTratamientosRaw, setAquappTratamientosRaw] = useState([]);
  const [aquappClientesMeta, setAquappClientesMeta] = useState([]);
  const [aquappYearFilter, setAquappYearFilter] = useState(() => localStorage.getItem('est_aquapp_year') || new Date().getFullYear().toString());
  const [aquappStats, setAquappStats] = useState({
    availableYears: [],
    muestrasChartData: [],
    tratamientosChartData: [],
    clientTableData: [],
    totalClientes: 0,
    totalTratamientos: 0,
    mesPico: '-'
  });

  const handleAquappYearChange = (newYear) => {
    const val = String(newYear);
    setAquappYearFilter(val);
    try {
      localStorage.setItem('est_aquapp_year', val);
    } catch (e) {}
  };

  // Avisomap State
  const [avisomapAvisosRaw, setAvisomapAvisosRaw] = useState([]);
  const [avisomapYearFilter, setAvisomapYearFilter] = useState(() => localStorage.getItem('est_avisomap_year') || 'Todos');
  const [avisomapStats, setAvisomapStats] = useState({
    total: 0,
    plagas: [],
    localidades: [],
    availableYears: []
  });

  // Workapp State
  const [jornadas, setJornadas] = useState([]);
  const [workappFiltro, setWorkappFiltro] = useState(() => {
    const saved = localStorage.getItem('est_workapp_filtro');
    return saved ? JSON.parse(saved) : { desde: '', hasta: '' };
  });

  React.useEffect(() => { localStorage.setItem('est_aquapp_year', aquappYearFilter); }, [aquappYearFilter]);
  React.useEffect(() => { localStorage.setItem('est_avisomap_year', avisomapYearFilter); }, [avisomapYearFilter]);
  React.useEffect(() => { localStorage.setItem('est_workapp_filtro', JSON.stringify(workappFiltro)); }, [workappFiltro]);
  const [workappResultados, setWorkappResultados] = useState({
    totalHoras: '0',
    totalExtras: '0',
    importe: '0',
    chartData: [],
    monthlyExtras: []
  });

  const [jornadaSearchQuery, setJornadaSearchQuery] = useState('');

  // Tareas State
  const [tareasRaw, setTareasRaw] = useState([]);
  const [tareasYearFilter, setTareasYearFilter] = useState(() => localStorage.getItem('est_tareas_year') || new Date().getFullYear().toString());
  const [tareasClientSearch, setTareasClientSearch] = useState('');
  const [tareasExpandedClients, setTareasExpandedClients] = useState({});
  const [tareasClientSectionOpen, setTareasClientSectionOpen] = useState(true);
  const [tareasDropdownClient, setTareasDropdownClient] = useState('all');
  const [tareasTypeMonthFilter, setTareasTypeMonthFilter] = useState('all');
  const [expandedTaskGroups, setExpandedTaskGroups] = useState({});
  const toggleTaskGroup = (groupName) => {
    setExpandedTaskGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };
  const [tareasStats, setTareasStats] = useState({
    availableYears: [],
    completedChartData: [],
    statusChartData: [],
    tasksByType: [],
    yearTasks: [],
    clientData: [],
    totalCompleted: 0,
    totalTasks: 0,
    cumplimiento: 0,
    mesPico: '-'
  });

  React.useEffect(() => { localStorage.setItem('est_tareas_year', tareasYearFilter); }, [tareasYearFilter]);

  const setDatePreset = (preset) => {
    const now = new Date();
    let start, end;
    const formatYMD = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    
    if (preset === 'este_mes') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (preset === 'mes_anterior') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0);
    } else if (preset === 'ultimos_3_meses') {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (preset === 'este_ano') {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31);
    }
    
    if (start && end) {
      setWorkappFiltro({ desde: formatYMD(start), hasta: formatYMD(end) });
    }
  };

  const jornadasEnRangoDetalle = useMemo(() => {
    if (!workappFiltro.desde || !workappFiltro.hasta || !jornadas || jornadas.length === 0) return [];
    
    const [dY, dM, dD] = workappFiltro.desde.split('-');
    const dateDesde = new Date(parseInt(dY), parseInt(dM) - 1, parseInt(dD));
    const [hY, hM, hD] = workappFiltro.hasta.split('-');
    const dateHasta = new Date(parseInt(hY), parseInt(hM) - 1, parseInt(hD));

    return jornadas.filter(j => {
      const jDate = parseJornadaDate(j.fecha);
      if (!jDate) return false;
      const inRange = jDate >= dateDesde && jDate <= dateHasta;
      if (!inRange) return false;

      if (jornadaSearchQuery.trim()) {
        const q = jornadaSearchQuery.toLowerCase();
        const matchFecha = (j.fecha || '').toLowerCase().includes(q);
        const matchMatricula = (j.matricula || '').toLowerCase().includes(q);
        const matchParadas = typeof j.paradas === 'string' 
          ? j.paradas.toLowerCase().includes(q) 
          : Array.isArray(j.paradas) 
            ? j.paradas.some(p => String(p).toLowerCase().includes(q)) 
            : false;
        return matchFecha || matchMatricula || matchParadas;
      }
      return true;
    }).sort((a, b) => {
      const da = parseJornadaDate(a.fecha);
      const db = parseJornadaDate(b.fecha);
      return db - da;
    });
  }, [jornadas, workappFiltro, jornadaSearchQuery]);

  React.useEffect(() => {
    const fetchJornadas = async () => {
      const { data } = await supabase.from('workapp_jornadas').select('*');
      if (data) {
        setJornadas(data);
        if (!workappFiltro.desde && !workappFiltro.hasta) {
          const now = new Date();
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          
          const formatYMD = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
          setWorkappFiltro({ desde: formatYMD(start), hasta: formatYMD(end) });
        }
      }
    };

    const fetchAvisos = async () => {
      const { data } = await supabase.from('avisomap_avisos').select('*');
      if (data) {
        setAvisomapAvisosRaw(data);
      }
    };

    const fetchAquapp = async () => {
      const [muestrasRes, tratRes, clientesRes] = await Promise.all([
        supabase.from('aquapp_muestras').select('id, fecha, hora, cliente_nombre, tipo_muestra').limit(5000),
        supabase.from('aquapp_tratamientos').select('id, fecha, hora, tipo_tratamiento, cliente_nombre, motivo').limit(5000),
        supabase.from('clientes').select('id, name, address').limit(5000)
      ]);
      if (muestrasRes.data) setAquappMuestrasRaw(muestrasRes.data);
      if (tratRes.data) {
        setAquappTratamientosRaw(tratRes.data.filter(t => (t.motivo || '').toLowerCase() !== 'companero'));
      }
      if (clientesRes.data) setAquappClientesMeta(clientesRes.data);
    };

    const fetchTareas = async () => {
      const { data } = await supabase.from('tareas_programadas').select('*, clientes(name)');
      if (data) setTareasRaw(data);
    };

    fetchJornadas();
    fetchAvisos();
    fetchAquapp();
    fetchTareas();
  }, []);

  React.useEffect(() => {
    if (aquappMuestrasRaw.length >= 0 && aquappTratamientosRaw.length >= 0) {
      const yearsSet = new Set();
      const getYear = (f) => {
        if (!f) return null;
        if (f.includes('-')) return f.split('-')[0];
        if (f.includes('/')) return f.split('/')[2];
        return null;
      };
      const getMonth = (f) => {
        if (!f) return null;
        if (f.includes('-')) return parseInt(f.split('-')[1], 10) - 1;
        if (f.includes('/')) return parseInt(f.split('/')[1], 10) - 1;
        return null;
      };

      aquappMuestrasRaw.forEach(m => { const y = getYear(m.fecha); if (y) yearsSet.add(y); });
      aquappTratamientosRaw.forEach(t => { const y = getYear(t.fecha); if (y) yearsSet.add(y); });
      
      const yearsArr = Array.from(yearsSet).sort((a,b) => b.localeCompare(a));

      const filterYear = aquappYearFilter || (yearsArr.length > 0 ? yearsArr[0] : new Date().getFullYear().toString());

      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const mData = months.map(m => ({ mes: m, ClientesSet: new Set() }));
      const tData = months.map(m => ({ mes: m, Hipercloracion: 0, Choque: 0, LimpTorres: 0, LimpDep: 0 }));
      const clientTable = {};

      const initClient = (name) => {
         if (!clientTable[name]) clientTable[name] = Array.from({length: 12}, () => []);
      };

      const aquappAddEvent = (name, mIdx, group, rawType) => {
        if (!name) return;
        initClient(name);
        const arr = clientTable[name][mIdx];
        const tLower = (rawType || '').toLowerCase();
        let evType = rawType;
        if (group === 'tratamiento') {
          if (tLower.includes('hiper')) evType = 'Hipercloracion';
          else if (tLower.includes('choque')) evType = 'Choque';
          else if (tLower.includes('torre')) evType = 'LimpTorres';
          else if (tLower.includes('dep')) evType = 'LimpDep';
          else evType = 'Hipercloracion';
        } else {
          if (tLower.includes('torre')) evType = 'Torre';
          else if (tLower.includes('pisci') || tLower.includes('jac')) evType = 'Piscina/Jacuzzi';
          else evType = 'Estandar';
        }

        if (!arr.some(a => a.group === group && a.type === evType)) {
          arr.push({ group, type: evType, rawType });
        }
      };

      aquappMuestrasRaw.forEach(m => {
        if (getYear(m.fecha) === filterYear) {
          const mIdx = getMonth(m.fecha);
          if (mIdx !== null && mIdx >= 0 && mIdx < 12) {
            if (m.cliente_nombre) {
              mData[mIdx].ClientesSet.add(m.cliente_nombre);
              aquappAddEvent(m.cliente_nombre, mIdx, 'muestra', m.tipo_muestra || 'Estandar');
            }
          }
        }
      });

      aquappTratamientosRaw.forEach(t => {
        if (getYear(t.fecha) === filterYear) {
          const mIdx = getMonth(t.fecha);
          if (mIdx !== null && mIdx >= 0 && mIdx < 12) {
             if (t.cliente_nombre) {
               mData[mIdx].ClientesSet.add(t.cliente_nombre);
               aquappAddEvent(t.cliente_nombre, mIdx, 'tratamiento', t.tipo_tratamiento);
             }

             const tLower = (t.tipo_tratamiento || '').toLowerCase();
             if (tLower.includes('hiper')) tData[mIdx].Hipercloracion++;
             else if (tLower.includes('choque')) tData[mIdx].Choque++;
             else if (tLower.includes('torre')) tData[mIdx].LimpTorres++;
             else if (tLower.includes('dep')) tData[mIdx].LimpDep++;
          }
        }
      });

      let totalTratamientosCount = 0;
      let peakMonth = 'ENE';
      let maxActivity = 0;

      months.forEach((m, idx) => {
        const mClients = mData[idx].ClientesSet.size;
        const tCount = tData[idx].Hipercloracion + tData[idx].Choque + tData[idx].LimpTorres + tData[idx].LimpDep;
        totalTratamientosCount += tCount;
        const monthActivity = mClients + tCount;
        if (monthActivity > maxActivity) {
          maxActivity = monthActivity;
          peakMonth = m.toUpperCase();
        }
      });

      const finalMData = mData.map(d => ({ mes: d.mes, Clientes: d.ClientesSet.size }));
      const clientTableArray = Object.keys(clientTable).map(name => ({
          name,
          months: clientTable[name]
      })).sort((a,b) => a.name.localeCompare(b.name));

      setAquappStats({
        availableYears: yearsArr,
        muestrasChartData: finalMData,
        tratamientosChartData: tData,
        clientTableData: clientTableArray,
        totalClientes: clientTableArray.length,
        totalTratamientos: totalTratamientosCount,
        mesPico: maxActivity > 0 ? peakMonth : '-'
      });
    }
  }, [aquappMuestrasRaw, aquappTratamientosRaw, aquappYearFilter]);

  const timelineAvailableYears = useMemo(() => {
    const currentY = new Date().getFullYear();
    const set = new Set();
    for (let y = 2020; y <= currentY + 1; y++) {
      set.add(String(y));
    }
    (aquappStats.availableYears || []).forEach(y => {
      if (y) set.add(String(y));
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [aquappStats.availableYears]);

  const timelineClientsData = useMemo(() => {
    const targetYear = String(aquappYearFilter || new Date().getFullYear());

    const parseAquappDate = (f) => {
      if (!f) return null;
      const clean = String(f).includes('T') ? String(f).split('T')[0] : String(f).trim();
      let y = 0, m = 0, d = 1;
      if (clean.includes('-')) {
        const parts = clean.split('-');
        y = parseInt(parts[0], 10) || 0;
        m = parseInt(parts[1], 10) || 0;
        d = parseInt(parts[2], 10) || 1;
      } else if (clean.includes('/')) {
        const parts = clean.split('/');
        d = parseInt(parts[0], 10) || 1;
        m = parseInt(parts[1], 10) || 0;
        y = parseInt(parts[2], 10) || 0;
      }
      if (!y || m < 1 || m > 12) return null;
      const dt = new Date(y, m - 1, d);
      return {
        year: String(y),
        monthIdx: m - 1,
        day: d,
        isoDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        timestamp: dt.getTime() || 0
      };
    };

    const addressByName = new Map();
    aquappClientesMeta.forEach(c => {
      if (c.name && c.address) {
        addressByName.set(c.name.trim().toLowerCase(), String(c.address).trim());
      }
    });

    const clientsMap = new Map();
    const ensureClient = (rawName) => {
      const name = String(rawName || '').trim();
      if (!name) return null;
      if (!clientsMap.has(name)) {
        clientsMap.set(name, {
          name,
          subtitle: addressByName.get(name.toLowerCase()) || '',
          months: Array.from({ length: 12 }, () => []),
          events: []
        });
      }
      return clientsMap.get(name);
    };

    // 1. Muestras: agrupar puntos del mismo cliente, día y tipo en 1 visita/actuación
    const muestraVisitSeen = new Set();
    aquappMuestrasRaw.forEach((m, idx) => {
      const parsed = parseAquappDate(m.fecha);
      if (!parsed || parsed.year !== targetYear || !m.cliente_nombre) return;
      const tLower = (m.tipo_muestra || '').toLowerCase();
      let evType = 'Estandar';
      if (tLower.includes('torre')) evType = 'Torre';
      else if (tLower.includes('pisci') || tLower.includes('jac')) evType = 'Piscina/Jacuzzi';

      const visitKey = `${m.cliente_nombre.trim().toLowerCase()}::${parsed.isoDate}::${evType}`;
      if (muestraVisitSeen.has(visitKey)) return;
      muestraVisitSeen.add(visitKey);

      const entry = ensureClient(m.cliente_nombre);
      if (!entry) return;
      const ev = {
        id: m.id || `m-${idx}-${parsed.isoDate}`,
        type: evType,
        fecha: parsed.isoDate,
        year: parsed.year,
        monthIdx: parsed.monthIdx,
        day: parsed.day,
        timestamp: parsed.timestamp,
        tecnico: 'Propio'
      };
      entry.months[parsed.monthIdx].push(ev);
      entry.events.push(ev);
    });

    // 2. Tratamientos individuales
    aquappTratamientosRaw.forEach((t, idx) => {
      const parsed = parseAquappDate(t.fecha);
      if (!parsed || parsed.year !== targetYear || !t.cliente_nombre) return;
      const tLower = (t.tipo_tratamiento || '').toLowerCase();
      let evType = 'Hipercloracion';
      if (tLower.includes('hiper')) evType = 'Hipercloracion';
      else if (tLower.includes('choque')) evType = 'Choque';
      else if (tLower.includes('torre')) evType = 'LimpTorres';
      else if (tLower.includes('dep')) evType = 'LimpDep';

      const entry = ensureClient(t.cliente_nombre);
      if (!entry) return;
      const ev = {
        id: t.id || `t-${idx}-${parsed.isoDate}`,
        type: evType,
        fecha: parsed.isoDate,
        year: parsed.year,
        monthIdx: parsed.monthIdx,
        day: parsed.day,
        timestamp: parsed.timestamp,
        tecnico: 'Propio'
      };
      entry.months[parsed.monthIdx].push(ev);
      entry.events.push(ev);
    });

    return Array.from(clientsMap.values())
      .filter(c => c.events.length > 0)
      .map(c => {
        c.events.sort((a, b) => a.timestamp - b.timestamp);
        c.months.forEach(arr => arr.sort((a, b) => a.timestamp - b.timestamp));
        return c;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }, [aquappMuestrasRaw, aquappTratamientosRaw, aquappClientesMeta, aquappYearFilter]);

  const filteredTareasClients = useMemo(() => {
    return (tareasStats.clientData || []).filter(c => {
      if (tareasDropdownClient && tareasDropdownClient !== 'all' && c.name !== tareasDropdownClient) {
        return false;
      }
      if (tareasClientSearch && !c.name?.toLowerCase().includes(tareasClientSearch.toLowerCase())) return false;
      return true;
    });
  }, [tareasStats.clientData, tareasClientSearch, tareasDropdownClient]);

  const currentTareasByType = useMemo(() => {
    const list = tareasStats.yearTasks || [];
    const filteredList = tareasTypeMonthFilter === 'all'
      ? list
      : list.filter(t => t.month === parseInt(tareasTypeMonthFilter, 10));

    const groupMap = {};
    filteredList.forEach(t => {
      const groupName = t.group || getTaskMacroGroup(t.name);
      const subType = t.type || 'Otros';
      if (!groupMap[groupName]) {
        groupMap[groupName] = { total: 0, realizadas: 0, subtypesMap: {} };
      }
      groupMap[groupName].total++;
      if (!groupMap[groupName].subtypesMap[subType]) {
        groupMap[groupName].subtypesMap[subType] = { total: 0, realizadas: 0 };
      }
      groupMap[groupName].subtypesMap[subType].total++;
      if (t.status === 'completed' || t.status === 'skipped') {
        groupMap[groupName].realizadas++;
        groupMap[groupName].subtypesMap[subType].realizadas++;
      }
    });

    return Object.keys(groupMap)
      .map(group => {
        const { total, realizadas, subtypesMap } = groupMap[group];
        const pct = total > 0 ? Math.round((realizadas / total) * 100) : 0;
        const color = TASK_MACRO_COLORS[group] || '#6366f1';
        const subtypes = Object.keys(subtypesMap)
          .map(subTipo => {
            const sub = subtypesMap[subTipo];
            return {
              tipo: subTipo,
              realizadas: sub.realizadas,
              total: sub.total,
              pct: sub.total > 0 ? Math.round((sub.realizadas / sub.total) * 100) : 0,
              color: TASK_TYPE_COLORS[subTipo] || color
            };
          })
          .sort((a, b) => b.total - a.total);
        return { group, color, realizadas, total, pct, subtypes };
      })
      .sort((a, b) => b.total - a.total);
  }, [tareasStats.yearTasks, tareasTypeMonthFilter]);

  React.useEffect(() => {
    if (avisomapAvisosRaw.length > 0) {
      const yearsSet = new Set();
      avisomapAvisosRaw.forEach(a => {
        if (a.fecha) {
          const y = a.fecha.split('-')[0];
          if (y && y.length === 4) yearsSet.add(y);
        }
      });
      const yearsArr = Array.from(yearsSet).sort((a,b) => b.localeCompare(a));

      const filtered = avisomapYearFilter === 'Todos' 
        ? avisomapAvisosRaw 
        : avisomapAvisosRaw.filter(a => a.fecha && a.fecha.startsWith(avisomapYearFilter));

      const total = filtered.length;
      const pStats = {};
      const lStats = {};

      filtered.forEach(aviso => {
        const plagas = parsePlagas(aviso.plagas);

        plagas.forEach(p => {
          let cleanP = p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
          
          // Unificar variantes de roedores
          const lowerP = cleanP.toLowerCase();
          if (lowerP.includes('rata') || lowerP.includes('raton') || lowerP.includes('ratón') || lowerP.includes('roedor')) {
            cleanP = 'Roedores';
          }

          if (!pStats[cleanP]) pStats[cleanP] = 0;
          pStats[cleanP]++;
        });
        
        const loc = aviso.localidad || 'Desconocida';
        if (!lStats[loc]) lStats[loc] = 0;
        lStats[loc]++;
      });

      const colors = ['#f43f5e', '#3b82f6', '#eab308', '#10b981', '#8b5cf6', '#0ea5e9'];
      
      const plagasArr = Object.keys(pStats).map((name, i) => ({
        name,
        count: pStats[name],
        percentage: total > 0 ? Math.round((pStats[name] / total) * 100) : 0,
        color: colors[i % colors.length]
      })).sort((a, b) => b.count - a.count);

      const localidadesArr = Object.keys(lStats).map((name, i) => ({
        name,
        count: lStats[name],
        percentage: total > 0 ? Math.round((lStats[name] / total) * 100) : 0,
        color: colors[(i+2) % colors.length]
      })).sort((a, b) => b.count - a.count);

      setAvisomapStats({ total, plagas: plagasArr, localidades: localidadesArr, availableYears: yearsArr });
    }
  }, [avisomapAvisosRaw, avisomapYearFilter]);

  React.useEffect(() => {
    if (jornadas.length > 0 && workappFiltro.desde && workappFiltro.hasta) {
      calculateWorkappStats();
    }
  }, [jornadas, workappFiltro]);

  // Tareas data processing
  React.useEffect(() => {
    if (tareasRaw.length === 0) return;

    const MONTH_NAMES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    const parseTaskDate = (dateStr) => {
      if (!dateStr) return null;
      let str = String(dateStr).trim();
      if (str.includes('T')) str = str.split('T')[0];
      str = str.replace(/-/g, '/');
      const parts = str.split('/');
      if (parts.length !== 3) return null;
      let d, m, y;
      if (parts[0].length === 4) { y = parseInt(parts[0]); m = parseInt(parts[1]) - 1; d = parseInt(parts[2]); }
      else { d = parseInt(parts[0]); m = parseInt(parts[1]) - 1; y = parseInt(parts[2]); }
      if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
      return { d, m, y };
    };

    const getTaskType = (taskName) => {
      if (!taskName) return 'Otros';
      const lower = taskName.toLowerCase().trim();
      if (lower.startsWith('semana')) return 'Visitas Semanales';
      if (lower.includes('muestra')) return 'Muestras';
      if (lower.includes('medicion') || lower.includes('medición')) return 'Mediciones';
      if (lower.includes('plaga') || lower.includes('desratiz') || lower.includes('desinsect')) return 'Control de Plagas';
      if (lower.includes('hiperclor')) return 'Hipercloración';
      if (lower.includes('choque')) return 'Choque Térmico';
      if (lower.includes('torre')) return 'Limp. Torres';
      if (lower.includes('deposito') || lower.includes('depósito')) return 'Limp. Depósitos';
      if (lower.includes('desinfec')) return 'Desinfección';
      return taskName;
    };

    // Flatten all tasks with client name and year info
    const allTasks = [];
    const yearsSet = new Set();

    tareasRaw.forEach(row => {
      let clientName = row.clientes?.name;
      if (!clientName && row.frecuencia) {
        const frec = row.frecuencia;
        if (frec.includes(':')) clientName = frec.split(':').slice(1).join(':').trim();
      }
      if (!clientName) clientName = 'Sin cliente';

      const rowYear = row.año ? String(row.año) : null;
      const rowMonthIdx = row.mes ? MONTH_NAMES_ES.indexOf(row.mes.trim().toLowerCase()) : -1;

      let tasksArr = [];
      if (typeof row.tareas_json === 'string') {
        try { tasksArr = JSON.parse(row.tareas_json); } catch(e) {}
      } else if (Array.isArray(row.tareas_json)) {
        tasksArr = row.tareas_json;
      }

      tasksArr.forEach(task => {
        const parsed = task.date ? parseTaskDate(task.date) : null;
        const taskYear = parsed ? String(parsed.y) : rowYear;
        // FIX: use row.mes as fallback when task.date is null
        const taskMonth = (parsed && parsed.m >= 0 && parsed.m < 12) ? parsed.m : (rowMonthIdx !== -1 ? rowMonthIdx : null);

        if (taskYear) yearsSet.add(taskYear);

        allTasks.push({
          name: task.name || 'Tarea',
          status: task.status || 'pending',
          year: taskYear,
          month: taskMonth,
          client: clientName,
          auto: !!task.auto,
          type: getTaskType(task.name),
          group: getTaskMacroGroup(task.name)
        });
      });
    });

    const yearsArr = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    const filterYear = tareasYearFilter || (yearsArr.length > 0 ? yearsArr[0] : new Date().getFullYear().toString());

    // Filter by selected year
    const yearTasks = allTasks.filter(t => t.year === filterYear);

    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    // Chart 1: Completed per month (completed + skipped = realizadas, matching Tareasapp)
    const completedByMonth = months.map((m, idx) => ({
      mes: m,
      Completadas: yearTasks.filter(t => (t.status === 'completed' || t.status === 'skipped') && t.month === idx).length
    }));

    // Chart 2: Status breakdown per month
    const statusByMonth = months.map((m, idx) => {
      const completadas = yearTasks.filter(t => t.status === 'completed' && t.month === idx).length;
      const omitidas = yearTasks.filter(t => t.status === 'skipped' && t.month === idx).length;
      const pendientes = yearTasks.filter(t => t.status === 'pending' && t.month === idx).length;
      const realizadas = completadas + omitidas;
      const total = realizadas + pendientes;
      const topLabel = total === 0 ? '' : (pendientes > 0 ? `${realizadas}/${total}` : `${realizadas}`);
      return {
        mes: m,
        Completadas: completadas,
        Omitidas: omitidas,
        Pendientes: pendientes,
        topLabel
      };
    });

    // KPIs - cumplimiento = (completed + skipped) / total, matching Tareasapp
    const totalCompleted = yearTasks.filter(t => t.status === 'completed').length;
    const totalSkipped = yearTasks.filter(t => t.status === 'skipped').length;
    const totalRealizadas = totalCompleted + totalSkipped;
    const totalAll = yearTasks.length;
    const cumplimiento = totalAll > 0 ? Math.round((totalRealizadas / totalAll) * 100) : 0;

    let mesPico = '-';
    let maxCompleted = 0;
    completedByMonth.forEach(d => {
      if (d.Completadas > maxCompleted) { maxCompleted = d.Completadas; mesPico = d.mes.toUpperCase(); }
    });

    // Chart 3: Tasks by type
    const typeMap = {};
    yearTasks.forEach(t => {
      if (!typeMap[t.type]) typeMap[t.type] = { total: 0, realizadas: 0 };
      typeMap[t.type].total++;
      if (t.status === 'completed' || t.status === 'skipped') typeMap[t.type].realizadas++;
    });
    const tasksByType = Object.keys(typeMap)
      .map(type => ({ tipo: type, Realizadas: typeMap[type].realizadas, Total: typeMap[type].total }))
      .sort((a, b) => b.Total - a.Total);

    // Client breakdown
    const clientMap = {};
    yearTasks.forEach(t => {
      if (!clientMap[t.client]) clientMap[t.client] = { completed: 0, skipped: 0, pending: 0, tasks: Array.from({ length: 12 }, () => []) };
      const c = clientMap[t.client];
      if (t.status === 'completed') c.completed++;
      else if (t.status === 'skipped') c.skipped++;
      else c.pending++;
      if (t.month !== null && t.month >= 0 && t.month < 12) {
        c.tasks[t.month].push({ name: t.name, status: t.status });
      }
    });

    const clientData = Object.keys(clientMap)
      .map(name => ({
        name,
        completed: clientMap[name].completed,
        skipped: clientMap[name].skipped,
        pending: clientMap[name].pending,
        total: clientMap[name].completed + clientMap[name].skipped + clientMap[name].pending,
        tasks: clientMap[name].tasks
      }))
      .sort((a, b) => (b.completed + b.skipped) - (a.completed + a.skipped));

    setTareasStats({
      availableYears: yearsArr,
      completedChartData: completedByMonth,
      statusChartData: statusByMonth,
      tasksByType,
      yearTasks,
      clientData,
      totalCompleted: totalRealizadas,
      totalTasks: totalAll,
      cumplimiento,
      mesPico: maxCompleted > 0 ? mesPico : '-'
    });
  }, [tareasRaw, tareasYearFilter]);

  const calculateWorkappStats = () => {
    if (!workappFiltro.desde || !workappFiltro.hasta) return;
    
    const [dY, dM, dD] = workappFiltro.desde.split('-');
    const dateDesde = new Date(parseInt(dY), parseInt(dM) - 1, parseInt(dD));
    const [hY, hM, hD] = workappFiltro.hasta.split('-');
    const dateHasta = new Date(parseInt(hY), parseInt(hM) - 1, parseInt(hD));

    let totalHoras = 0;
    let totalExtras = 0;
    let diasList = [];

    const monthsMap = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const mLabel = d.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase();
      monthsMap[`${d.getFullYear()}-${d.getMonth()}`] = { label: mLabel, value: 0 };
    }

// Helpers parseJornadaDate & parseTimeStr are available globally

    const jornadasEnRango = jornadas.filter(j => {
      const jDate = parseJornadaDate(j.fecha);
      if (!jDate) return false;
      
      const mKey = `${jDate.getFullYear()}-${jDate.getMonth()}`;
      if (monthsMap[mKey] !== undefined) {
        const ext = parseTimeStr(j.horas_extras);
        monthsMap[mKey].value += ext;
      }

      return jDate >= dateDesde && jDate <= dateHasta;
    }).sort((a, b) => {
      const aDate = parseJornadaDate(a.fecha);
      const bDate = parseJornadaDate(b.fecha);
      return aDate - bDate; 
    });

    jornadasEnRango.forEach(j => {
      const jDate = parseJornadaDate(j.fecha);
      if (!jDate) return;
      const jd = String(jDate.getDate()).padStart(2, '0');
      const jm = String(jDate.getMonth() + 1).padStart(2, '0');
      
      const horasNum = parseTimeStr(j.horas_calculadas);
      const extrasNum = parseTimeStr(j.horas_extras);
      totalHoras += horasNum;
      totalExtras += extrasNum;
      if (extrasNum > 0) {
        diasList.push({ date: `${jd}/${jm}`, value: parseFloat(extrasNum.toFixed(2)) });
      }
    });

    setWorkappResultados({
      totalHoras: totalHoras.toFixed(1),
      totalExtras: totalExtras.toFixed(1),
      importe: (totalExtras * 11).toFixed(2),
      chartData: diasList,
      monthlyExtras: Object.values(monthsMap)
    });
  };

  const renderAquappStats = () => (
    <div className="stats-section animate-fade-in">
      {/* Year Filter Header */}
      <div className="stats-chart-card stats-year-selector-card">
        <div className="stats-year-selector-inner">
          <div className="stats-year-title">
            <Filter size={18} color="#0ea5e9" />
            <h3>AÑO DE ANÁLISIS</h3>
          </div>
          <div className="stats-year-dropdown-wrap">
            <Calendar size={16} color="var(--text-muted)" style={{marginRight: '8px'}} />
            <select 
              value={aquappYearFilter} 
              onChange={(e) => handleAquappYearChange(e.target.value)}
              className="stats-year-select"
            >
              {aquappStats.availableYears?.length === 0 ? (
                 <option value={new Date().getFullYear().toString()}>{new Date().getFullYear()}</option>
              ) : (
                 aquappStats.availableYears?.map(y => (
                   <option key={y} value={y}>{y}</option>
                 ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(14, 165, 233, 0.12)', color: '#0ea5e9' }}>
            <Users size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">CLIENTES ATENDIDOS</span>
            <span className="stats-kpi-val">{aquappStats.totalClientes || 0}</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(168, 85, 247, 0.12)', color: '#a855f7' }}>
            <FlaskConical size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">TRATAMIENTOS</span>
            <span className="stats-kpi-val">{aquappStats.totalTratamientos || 0}</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
            <Trophy size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">MES PICO</span>
            <span className="stats-kpi-val">{aquappStats.mesPico || '-'}</span>
          </div>
        </div>
      </div>

      {/* Modern Charts Grid (2 columns on desktop) */}
      <div className="stats-charts-row">
        {/* Actividad de Clientes */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header">
            <Droplet size={18} color="#0ea5e9" />
            <h3>CLIENTES ATENDIDOS</h3>
          </div>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={aquappStats.muestrasChartData}
                margin={{ top: 25, right: 10, left: 10, bottom: 5 }}
              >
                <XAxis 
                  dataKey="mes" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }} 
                />
                <YAxis hide={true} domain={[0, 'dataMax + 4']} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(14, 165, 233, 0.08)', radius: 6 }} 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: '0.85rem' }}
                />
                <Bar dataKey="Clientes" fill="#0ea5e9" radius={[6, 6, 0, 0]} barSize={22}>
                  <LabelList dataKey="Clientes" position="top" fill="var(--text-secondary)" fontSize={11} fontWeight={700} formatter={(val) => val > 0 ? val : ''} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tratamientos Realizados */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header">
            <FlaskConical size={18} color="#a855f7" />
            <h3>TRATAMIENTOS REALIZADOS</h3>
          </div>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={aquappStats.tratamientosChartData}
                margin={{ top: 20, right: 10, left: 10, bottom: 5 }}
              >
                <XAxis 
                  dataKey="mes" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }} 
                />
                <YAxis hide={true} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(168, 85, 247, 0.08)', radius: 6 }} 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: '0.85rem' }}
                />
                <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '12px', fontSize: '0.75rem', fontWeight: 600 }} />
                <Bar dataKey="Hipercloracion" name="Hipercloración" stackId="a" fill="#a855f7" />
                <Bar dataKey="Choque" name="Choque" stackId="a" fill="#f43f5e" />
                <Bar dataKey="LimpTorres" name="L. Torres" stackId="a" fill="#3b82f6" />
                <Bar dataKey="LimpDep" name="L. Depósitos" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Resumen por Cliente (Línea de Tiempo Anual) */}
      <ClientTimelineSummary
        clients={timelineClientsData}
        selectedYear={aquappYearFilter}
        availableYears={timelineAvailableYears}
        onYearChange={handleAquappYearChange}
      />
    </div>
  );

  const renderAvisomapStats = () => (
    <div className="stats-section animate-fade-in">
      <div className="stats-chart-card" style={{padding: '20px', marginBottom: '24px'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', color: '#10b981'}}>
          <Filter size={18} />
          <h3 style={{margin: 0}}>FILTRO POR AÑO</h3>
        </div>
        <div style={{display: 'flex', alignItems: 'center', background: 'var(--bg-card-hover)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 12px'}}>
          <Calendar size={16} color="var(--text-muted)" style={{marginRight: '8px'}} />
          <select 
            value={avisomapYearFilter} 
            onChange={(e) => setAvisomapYearFilter(e.target.value)}
            style={{border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.9rem', color: 'var(--text-secondary)'}}
          >
            <option value="Todos">Histórico (Todos los años)</option>
            {avisomapStats.availableYears?.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="stats-total-banner" style={{background: 'linear-gradient(135deg, #10b981, #059669)'}}>
        <Bug size={20} color="white"/>
        <span>{avisomapStats.total} avisos en {avisomapYearFilter === 'Todos' ? 'total' : avisomapYearFilter}</span>
      </div>

      <div className="stats-chart-card">
        <div className="stats-card-title-row">
          <Bug size={20} color="#22c55e" />
          <div>
            <h3>Tipo de Plaga</h3>
            <p className="stats-subtitle">Distribución por tipo</p>
          </div>
        </div>
        {avisomapStats.plagas.length === 0 ? (
          <p style={{textAlign: 'center', color: 'var(--text-muted)'}}>No hay datos de plagas.</p>
        ) : (
          <div className="stats-bar-list">
            {avisomapStats.plagas.map(stat => (
              <div key={stat.name} className="stats-bar-item">
                <div className="stats-bar-info">
                  <span><Bug size={14} color="var(--text-muted)"/> {stat.name}</span>
                  <span className="stats-bar-numbers">{stat.count} avisos · <strong>{stat.percentage}%</strong></span>
                </div>
                <div className="stats-bar-bg">
                  <div className="stats-bar-fill" style={{width: `${stat.percentage}%`, backgroundColor: stat.color}}></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="stats-chart-card">
        <div className="stats-card-title-row">
          <MapPin size={20} color="#22c55e" />
          <div>
            <h3>Por Localidad</h3>
            <p className="stats-subtitle">Distribución geográfica</p>
          </div>
        </div>
        {avisomapStats.localidades.length === 0 ? (
          <p style={{textAlign: 'center', color: 'var(--text-muted)'}}>No hay datos de localidades.</p>
        ) : (
          <div className="stats-bar-list">
            {avisomapStats.localidades.map(stat => (
              <div key={stat.name} className="stats-bar-item">
                <div className="stats-bar-info">
                  <span>{stat.name}</span>
                  <span className="stats-bar-numbers">{stat.count} avisos · <strong>{stat.percentage}%</strong></span>
                </div>
                <div className="stats-bar-bg">
                  <div className="stats-bar-fill" style={{width: `${stat.percentage}%`, backgroundColor: stat.color}}></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const exportarJornadaPDF = () => {
    if (!workappFiltro.desde || !workappFiltro.hasta) {
      window.__toast?.error("Debes seleccionar un rango de fechas.");
      return;
    }

    const doc = new jsPDF('landscape');
    
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59);
    doc.text('Resumen de Jornada (' + workappFiltro.desde + ' al ' + workappFiltro.hasta + ')', 14, 22);

    const [dY, dM, dD] = workappFiltro.desde.split('-');
    const dateDesde = new Date(parseInt(dY), parseInt(dM) - 1, parseInt(dD));
    const [hY, hM, hD] = workappFiltro.hasta.split('-');
    const dateHasta = new Date(parseInt(hY), parseInt(hM) - 1, parseInt(hD));

    const jornadasEnRango = jornadas.filter(j => {
      const jDate = parseJornadaDate(j.fecha);
      if (!jDate) return false;
      return jDate >= dateDesde && jDate <= dateHasta;
    }).sort((a, b) => {
      return parseJornadaDate(a.fecha) - parseJornadaDate(b.fecha); 
    });

    if (jornadasEnRango.length === 0) {
      window.__toast?.warning("No hay jornadas en ese rango de fechas.");
      return;
    }

    const enrichParada = (parada, dateStr) => {
      let details = [];
      const pLower = parada.toLowerCase();

      const trats = aquappTratamientosRaw.filter(t => isSameDate(t.fecha, dateStr) && t.cliente_nombre && t.cliente_nombre.toLowerCase() === pLower);
      if (trats.length > 0) {
        const tipos = [...new Set(trats.map(t => t.tipo_tratamiento || 'Tratamiento'))];
        details.push(tipos.join('/'));
      }

      const muestras = aquappMuestrasRaw.filter(m => isSameDate(m.fecha, dateStr) && m.cliente_nombre && m.cliente_nombre.toLowerCase() === pLower);
      if (muestras.length > 0) {
        details.push('Muestras');
      }

      if (pLower.includes('aviso mapfre') || pLower.includes('mapfre')) {
        const locMatch = pLower.replace(/aviso mapfre/g, '').replace(/mapfre/g, '').trim();
        const avisos = avisomapAvisosRaw.filter(a => isSameDate(a.fecha, dateStr));
        const matchingAvisos = locMatch 
          ? avisos.filter(a => a.localidad && a.localidad.toLowerCase().includes(locMatch))
          : avisos;
        
        if (matchingAvisos.length > 0) {
          const addresses = matchingAvisos.map(a => {
            const dir = (a.direccion || '').trim();
            const loc = (a.localidad || '').trim();
            if (dir && loc && !dir.toLowerCase().includes(loc.toLowerCase())) {
              return `${dir} (${loc})`;
            }
            return dir || loc;
          }).filter(Boolean);
          if (addresses.length > 0) details.push(addresses.join(' | '));
        }
      }

      if (details.length > 0) {
        return parada + ' (' + details.join(' + ') + ')';
      }
      return parada;
    };

    const tableData = jornadasEnRango.map(j => {
      let paradasArr = [];
      if (Array.isArray(j.paradas)) {
        paradasArr = j.paradas;
      } else if (typeof j.paradas === 'string') {
        try {
          const parsed = JSON.parse(j.paradas);
          if (Array.isArray(parsed)) paradasArr = parsed;
          else paradasArr = [j.paradas];
        } catch {
          let cleaned = j.paradas.replace(/^\["?|"?]$/g, '').replace(/","/g, '|||');
          paradasArr = cleaned.split('|||');
        }
      }
      
      let ruta = paradasArr.map(p => enrichParada(p.trim(), j.fecha)).join(', ');

      let fechaFmt = j.fecha;
      const jDate = parseJornadaDate(j.fecha);
      if (jDate) {
        const dd = String(jDate.getDate()).padStart(2, '0');
        const mm = String(jDate.getMonth() + 1).padStart(2, '0');
        const yy = String(jDate.getFullYear()).slice(-2);
        fechaFmt = `${dd}/${mm}/${yy}`;
      }

      const hIni = (j.hora_inicio || '').substring(0, 5);
      const hFin = (j.hora_fin || '').substring(0, 5);
      const horario = (hIni || hFin) ? hIni + ' - ' + hFin : '';

      return [
        fechaFmt,
        horario,
        j.matricula || '',
        ruta || 'Sin paradas',
        formatTime(j.horas_calculadas),
        formatTime(j.horas_extras)
      ];
    });

    autoTable(doc, {
      startY: 30,
      head: [['Fecha', 'Horario', 'Vehiculo', 'Ruta / Paradas', 'Horas', 'Extras']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [139, 92, 246] },
      styles: { fontSize: 9.5, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 22, halign: 'center' },
        1: { cellWidth: 26, halign: 'center' },
        2: { cellWidth: 28, halign: 'center' },
        3: { cellWidth: 'auto' },
        4: { cellWidth: 18, halign: 'center' },
        5: { cellWidth: 18, halign: 'center' }
      },
    });

    doc.save('Jornada_' + workappFiltro.desde + '_al_' + workappFiltro.hasta + '.pdf');
  };



  const renderWorkappStats = () => (
    <div className="stats-section animate-fade-in">
      {/* Filtro de Fechas y Presets */}
      <div className="stats-chart-card workapp-filter-card">
        <div className="workapp-filter-header">
          <div className="stats-year-title" style={{ color: '#8b5cf6' }}>
            <Filter size={18} color="#8b5cf6" />
            <h3>PERIODO DE ANÁLISIS</h3>
          </div>
          
          <button 
            type="button"
            onClick={exportarJornadaPDF}
            className="btn-export-pdf"
          >
            <Download size={16} />
            <span>Exportar PDF</span>
          </button>
        </div>

        {/* Quick Presets */}
        <div className="workapp-presets-bar">
          <button 
            type="button" 
            className="workapp-preset-btn"
            onClick={() => setDatePreset('este_mes')}
          >
            Este Mes
          </button>
          <button 
            type="button" 
            className="workapp-preset-btn"
            onClick={() => setDatePreset('mes_anterior')}
          >
            Mes Anterior
          </button>
          <button 
            type="button" 
            className="workapp-preset-btn"
            onClick={() => setDatePreset('ultimos_3_meses')}
          >
            Últimos 3 Meses
          </button>
          <button 
            type="button" 
            className="workapp-preset-btn"
            onClick={() => setDatePreset('este_ano')}
          >
            Año Completo
          </button>
        </div>

        {/* Date Inputs */}
        <div className="workapp-dates-wrap">
          <div className="workapp-date-field">
            <label>Desde</label>
            <div className="workapp-date-input-wrap">
              <Calendar size={15} color="var(--text-muted)" />
              <input 
                type="date" 
                value={workappFiltro.desde} 
                onChange={e => setWorkappFiltro({...workappFiltro, desde: e.target.value})} 
              />
            </div>
          </div>

          <div className="workapp-date-field">
            <label>Hasta</label>
            <div className="workapp-date-input-wrap">
              <Calendar size={15} color="var(--text-muted)" />
              <input 
                type="date" 
                value={workappFiltro.hasta} 
                onChange={e => setWorkappFiltro({...workappFiltro, hasta: e.target.value})} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
            <Clock size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">HORAS TRABAJADAS</span>
            <span className="stats-kpi-val">{workappResultados.totalHoras} h</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(244, 63, 94, 0.12)', color: '#f43f5e' }}>
            <Zap size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">HORAS EXTRAS</span>
            <span className="stats-kpi-val" style={{ color: '#f43f5e' }}>{workappResultados.totalExtras} h</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
            <Euro size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">IMPORTE EXTRAS (11€/H)</span>
            <span className="stats-kpi-val" style={{ color: '#10b981' }}>{workappResultados.importe} €</span>
          </div>
        </div>
      </div>

      {/* Modern Charts Grid (2 columns on desktop) */}
      <div className="stats-charts-row">
        {/* Extras Últimos 6 Meses */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header">
            <Calendar size={18} color="#8b5cf6" />
            <h3>EXTRAS ÚLTIMOS 6 MESES</h3>
          </div>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={workappResultados.monthlyExtras}
                margin={{ top: 25, right: 10, left: 10, bottom: 5 }}
              >
                <XAxis 
                  dataKey="label" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }} 
                />
                <YAxis hide={true} domain={[0, 'dataMax + 2']} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(139, 92, 246, 0.08)', radius: 6 }} 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: '0.85rem' }}
                />
                <Bar dataKey="value" name="Horas Extras" fill="#8b5cf6" radius={[6, 6, 0, 0]} barSize={24}>
                  <LabelList dataKey="value" position="top" fill="var(--text-secondary)" fontSize={11} fontWeight={700} formatter={(val) => val > 0 ? `${val}h` : ''} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Horas Extras por Día */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header">
            <Zap size={18} color="#f43f5e" />
            <h3>HORAS EXTRAS POR DÍA</h3>
          </div>
          <div style={{ width: '100%', height: '240px' }}>
            {workappResultados.chartData.length === 0 ? (
              <div className="client-empty-state" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ fontWeight: 700, color: 'var(--text-muted)', margin: 0 }}>Sin horas extras en el rango</p>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-faint)', marginTop: '4px' }}>No hay registros con horas extras en este periodo.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workappResultados.chartData}
                  margin={{ top: 25, right: 10, left: 10, bottom: 5 }}
                >
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: 'var(--text-muted)', fontSize: 10, fontWeight: 600 }} 
                  />
                  <YAxis hide={true} domain={[0, 'dataMax + 1.5']} />
                  <RechartsTooltip 
                    cursor={{ fill: 'rgba(244, 63, 94, 0.08)', radius: 6 }} 
                    contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: '0.85rem' }}
                  />
                  <Bar dataKey="value" name="Horas Extras" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={workappResultados.chartData.length > 12 ? 14 : 22}>
                    <LabelList dataKey="value" position="top" fill="var(--text-secondary)" fontSize={10} fontWeight={700} formatter={(val) => val > 0 ? `${val}h` : ''} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Detalle Diario de Jornadas (Tarjeta Interactiva) */}
      <div className="stats-chart-card client-summary-card">
        <div className="client-summary-header">
          <div className="client-summary-title">
            <Briefcase size={20} color="#8b5cf6" />
            <h2>DETALLE DE JORNADAS</h2>
            <span className="client-count-pill" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
              {jornadasEnRangoDetalle.length}
            </span>
          </div>

          <div className="client-search-box">
            <Search size={16} color="var(--text-muted)" />
            <input 
              type="text" 
              placeholder="Buscar por matrícula, parada o fecha..." 
              value={jornadaSearchQuery}
              onChange={(e) => setJornadaSearchQuery(e.target.value)}
            />
            {jornadaSearchQuery && (
              <button 
                type="button" 
                className="search-clear-btn" 
                onClick={() => setJornadaSearchQuery('')}
                title="Borrar búsqueda"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="jornadas-detail-list">
          {jornadasEnRangoDetalle.length === 0 ? (
            <div className="client-empty-state">
              <p style={{ fontWeight: 700, color: 'var(--text-muted)', margin: 0 }}>No hay jornadas en el periodo seleccionado</p>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-faint)', marginTop: '4px' }}>
                Prueba a ajustar las fechas del filtro o el término de búsqueda.
              </p>
            </div>
          ) : (
            jornadasEnRangoDetalle.map((j, idx) => {
              let paradasArr = [];
              if (Array.isArray(j.paradas)) {
                paradasArr = j.paradas;
              } else if (typeof j.paradas === 'string') {
                try {
                  const parsed = JSON.parse(j.paradas);
                  if (Array.isArray(parsed)) paradasArr = parsed;
                  else paradasArr = [j.paradas];
                } catch {
                  let cleaned = j.paradas.replace(/^\["?|"?]$/g, '').replace(/","/g, '|||');
                  paradasArr = cleaned.split('|||');
                }
              }

              const jDate = parseJornadaDate(j.fecha);
              const dateLabel = jDate 
                ? jDate.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' })
                : j.fecha;
              const hIni = (j.hora_inicio || '').substring(0, 5);
              const hFin = (j.hora_fin || '').substring(0, 5);
              const horario = (hIni || hFin) ? `${hIni} - ${hFin}` : '';
              const extras = parseFloat(j.horas_extras) || 0;

              return (
                <div key={j.id || idx} className="jornada-item-card">
                  <div className="jornada-item-header">
                    <div className="jornada-item-left">
                      <span className="jornada-date-badge">
                        <Calendar size={14} />
                        {dateLabel}
                      </span>
                      {horario && (
                        <span className="jornada-schedule-badge">
                          <Clock size={13} />
                          {horario}
                        </span>
                      )}
                      {j.matricula && (
                        <span className="jornada-matricula-badge">
                          <Car size={13} />
                          {j.matricula}
                        </span>
                      )}
                    </div>

                    <div className="jornada-item-right">
                      <span className="jornada-hours-badge">
                        {formatTime(j.horas_calculadas)}
                      </span>
                      {extras > 0 && (
                        <span className="jornada-extras-badge">
                          <Zap size={12} />
                          +{formatTime(j.horas_extras)}
                        </span>
                      )}
                    </div>
                  </div>

                  {paradasArr.length > 0 && (
                    <div className="jornada-paradas-wrap">
                      {paradasArr.map((p, pIdx) => {
                        const trimmed = (typeof p === 'string' ? p : String(p)).trim();
                        if (!trimmed) return null;
                        return (
                          <span key={pIdx} className="jornada-parada-tag">
                            <MapPin size={11} color="#8b5cf6" />
                            {trimmed}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  const renderTareasStats = () => (
    <div className="stats-section animate-fade-in">
      {/* Year Filter */}
      <div className="stats-chart-card stats-year-selector-card">
        <div className="stats-year-selector-inner">
          <div className="stats-year-title">
            <Filter size={18} color="#4f46e5" />
            <h3>AÑO DE ANÁLISIS</h3>
          </div>
          <div className="stats-year-dropdown-wrap">
            <Calendar size={16} color="var(--text-muted)" style={{marginRight: '8px'}} />
            <select 
              value={tareasYearFilter} 
              onChange={(e) => setTareasYearFilter(e.target.value)}
              className="stats-year-select"
            >
              {tareasStats.availableYears?.length === 0 ? (
                <option value={new Date().getFullYear().toString()}>{new Date().getFullYear()}</option>
              ) : (
                tareasStats.availableYears?.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(34, 197, 94, 0.12)', color: '#22c55e' }}>
            <CalendarCheck size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">COMPLETADAS</span>
            <span className="stats-kpi-val">{tareasStats.totalCompleted}</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(79, 70, 229, 0.12)', color: '#4f46e5' }}>
            <TrendingUp size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">CUMPLIMIENTO</span>
            <span className="stats-kpi-val">{tareasStats.cumplimiento}%</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-icon-wrap" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
            <Trophy size={24} />
          </div>
          <div className="stats-kpi-info">
            <span className="stats-kpi-label">MES MÁS ACTIVO</span>
            <span className="stats-kpi-val">{tareasStats.mesPico}</span>
          </div>
        </div>
      </div>

      {/* Charts & Breakdown Row (Opción A: Cumplimiento por mes + Actuaciones por tipo lado a lado) */}
      <div className="stats-charts-row tareas-main-row">
        {/* Cumplimiento por mes */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header">
            <TrendingUp size={18} color="#22c55e" />
            <h3>CUMPLIMIENTO POR MES</h3>
          </div>
          <div style={{ width: '100%', height: '260px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={tareasStats.statusChartData}
                margin={{ top: 24, right: 10, left: 10, bottom: 5 }}
              >
                <XAxis 
                  dataKey="mes" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }} 
                />
                <YAxis hide={true} domain={[0, 'dataMax + 14']} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(34, 197, 94, 0.08)', radius: 6 }} 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: '0.85rem' }}
                />
                <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '12px', fontSize: '0.75rem', fontWeight: 600 }} />
                <Bar dataKey="Completadas" name="✅ Completadas" stackId="a" fill="#22c55e" />
                <Bar dataKey="Omitidas" name="⏭️ Omitidas" stackId="a" fill="#f59e0b" />
                <Bar dataKey="Pendientes" name="⏳ Pendientes" stackId="a" fill="#94a3b8" radius={[6, 6, 0, 0]}>
                  <LabelList dataKey="topLabel" position="top" fill="var(--text-secondary)" fontSize={10} fontWeight={700} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Actuaciones por tipo agrupadas en 4 bloques */}
        <div className="stats-chart-card modern-chart-card">
          <div className="modern-chart-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <Layers size={18} color="#4f46e5" />
              <h3 style={{ margin: 0 }}>ACTUACIONES POR TIPO</h3>
              <span className="client-count-pill" style={{ background: 'rgba(79, 70, 229, 0.12)', color: '#4f46e5' }}>
                {currentTareasByType.reduce((acc, t) => acc + t.realizadas, 0)} de {currentTareasByType.reduce((acc, t) => acc + t.total, 0)} realizadas
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Filter size={14} color="var(--text-muted)" />
              <select
                value={tareasTypeMonthFilter}
                onChange={(e) => setTareasTypeMonthFilter(e.target.value)}
                className="stats-year-select"
                style={{ padding: '6px 12px', fontSize: '0.82rem', background: 'var(--bg-card-hover)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', cursor: 'pointer' }}
              >
                <option value="all">Todo el año {tareasYearFilter}</option>
                {['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'].map((mesName, idx) => (
                  <option key={mesName} value={idx}>{mesName}</option>
                ))}
              </select>
            </div>
          </div>

          {currentTareasByType.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No hay actuaciones registradas para este periodo.
            </div>
          ) : (
            <div className="tareas-group-list">
              {currentTareasByType.map(item => {
                const isExpanded = !!expandedTaskGroups[item.group];
                const subCount = item.subtypes.length;
                return (
                  <div
                    key={item.group}
                    className={`tareas-group-card ${isExpanded ? 'expanded' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onClick={() => toggleTaskGroup(item.group)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleTaskGroup(item.group);
                      }
                    }}
                  >
                    <div className="tareas-group-header">
                      <span className="tareas-group-title">
                        <span className="tareas-group-dot" style={{ backgroundColor: item.color }} />
                        <span>{item.group}</span>
                        <span className="tareas-group-subcount">
                          {subCount} {subCount === 1 ? 'tipo' : 'tipos'}
                        </span>
                        <span className="tareas-group-chevron">
                          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </span>
                      </span>
                      <span className="tareas-group-numbers">
                        <strong>{item.realizadas}</strong> de {item.total} · <strong style={{ color: item.color }}>{item.pct}%</strong>
                      </span>
                    </div>

                    <div className="stats-bar-bg" style={{ height: '10px', backgroundColor: 'var(--bg-card-hover)', borderRadius: '999px', overflow: 'hidden', display: 'flex' }}>
                      <div
                        className="stats-bar-fill"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.color,
                          borderRadius: '999px',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>

                    {isExpanded && (
                      <div
                        className="tareas-group-sublist animate-fade-in"
                        style={{ borderLeftColor: item.color }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.subtypes.map(sub => (
                          <div key={sub.tipo} className="tareas-sub-item">
                            <div className="tareas-sub-info">
                              <span className="tareas-sub-name">
                                <span className="tareas-sub-dot" style={{ backgroundColor: sub.color }} />
                                {sub.tipo}
                              </span>
                              <span className="tareas-sub-numbers">
                                <strong>{sub.realizadas}</strong> de {sub.total} · <strong style={{ color: sub.color }}>{sub.pct}%</strong>
                              </span>
                            </div>
                            <div className="tareas-sub-bar-bg">
                              <div
                                className="tareas-sub-bar-fill"
                                style={{ width: `${sub.pct}%`, backgroundColor: sub.color }}
                              />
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
      </div>

      {/* Client Summary Accordion - Collapsible */}
      <div className={`stats-chart-card client-summary-card ${tareasClientSectionOpen ? 'open' : ''}`} style={{ marginTop: '16px' }}>
        <div 
          className="client-summary-header"
          onClick={() => setTareasClientSectionOpen(prev => !prev)}
          style={{ cursor: 'pointer', marginBottom: tareasClientSectionOpen ? '18px' : 0, userSelect: 'none' }}
        >
          <div className="client-summary-title">
            <Users size={20} color="#4f46e5" />
            <h2>RESUMEN POR CLIENTE</h2>
            <span className="client-count-pill">{filteredTareasClients.length} clientes</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4f46e5' }}>
              {tareasClientSectionOpen ? 'Ocultar clientes' : 'Desplegar clientes'}
            </span>
            <div
              style={{
                background: 'var(--bg-card-hover)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
                color: 'var(--text-main)'
              }}
            >
              {tareasClientSectionOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </div>
          </div>
        </div>

        {tareasClientSectionOpen && (
          <div className="animate-fade-in">
            {/* Filter controls: Desplegable de clientes + Buscador */}
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '18px' }}>
              <div style={{ flex: '1 1 280px', minWidth: '240px' }}>
                <select
                  value={tareasDropdownClient}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTareasDropdownClient(val);
                    if (val && val !== 'all') {
                      setTareasExpandedClients(prev => ({ ...prev, [val]: true }));
                    }
                  }}
                  className="stats-year-select"
                  style={{
                    width: '100%',
                    padding: '9px 16px',
                    background: 'var(--bg-card-hover)',
                    border: '1px solid var(--border)',
                    borderRadius: '999px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">👥 Ver todos los clientes ({tareasStats.clientData?.length || 0})</option>
                  {(tareasStats.clientData || []).map(c => {
                    const r = c.completed + c.skipped;
                    const p = c.total > 0 ? Math.round((r / c.total) * 100) : 0;
                    return (
                      <option key={c.name} value={c.name}>
                        {c.name} ({r}/{c.total} · {p}%)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="client-search-box" style={{ flex: '1 1 200px', minWidth: '180px' }}>
                <Search size={16} color="var(--text-muted)" />
                <input 
                  type="text" 
                  placeholder="Filtrar por nombre..." 
                  value={tareasClientSearch}
                  onChange={(e) => setTareasClientSearch(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                />
                {tareasClientSearch && (
                  <button type="button" className="btn-clear-search" onClick={(e) => { e.stopPropagation(); setTareasClientSearch(''); }} title="Borrar búsqueda">
                    <X size={16} />
                  </button>
                )}
              </div>

              {tareasDropdownClient !== 'all' && (
                <button
                  type="button"
                  onClick={() => setTareasDropdownClient('all')}
                  className="btn-clear-treatment-filters"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  ✕ Mostrar todos
                </button>
              )}
            </div>

            {/* Scrollable list for clients */}
            <div className="client-accordion-list tareas-client-scrollable-list">
              {filteredTareasClients.length === 0 ? (
                <div className="client-empty-state">
                  <p style={{ fontWeight: 700, color: 'var(--text-muted)', margin: 0 }}>No se encontraron clientes</p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-faint)', marginTop: '4px' }}>
                    Prueba a cambiar el filtro o el texto de búsqueda.
                  </p>
                </div>
              ) : (
                filteredTareasClients.map(client => {
                  const isExpanded = tareasDropdownClient !== 'all' ? true : !!tareasExpandedClients[client.name];
                  const realizadas = client.completed + client.skipped;
                  const pct = client.total > 0 ? Math.round((realizadas / client.total) * 100) : 0;

                  return (
                    <div key={client.name} className={`client-accordion-item ${isExpanded ? 'expanded' : ''}`} style={{ flexShrink: 0, minHeight: '52px' }}>
                      <div 
                        className="client-accordion-header"
                        onClick={() => setTareasExpandedClients(prev => ({ ...prev, [client.name]: !isExpanded }))}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTareasExpandedClients(prev => ({ ...prev, [client.name]: !isExpanded })); }}}
                      >
                        <span className="client-name-text">{client.name}</span>
                        <div className="client-header-right">
                          <div className="client-treatment-dots">
                            <span className="client-type-dot" style={{ backgroundColor: '#22c55e' }} title={`Completadas: ${client.completed}`} />
                            {client.skipped > 0 && <span className="client-type-dot" style={{ backgroundColor: '#f59e0b' }} title={`Omitidas: ${client.skipped}`} />}
                            {client.pending > 0 && <span className="client-type-dot" style={{ backgroundColor: '#94a3b8' }} title={`Pendientes: ${client.pending}`} />}
                          </div>
                          <span className="client-treatment-badge" title="Actuaciones realizadas / total del año">
                            {realizadas}/{client.total} ({pct}%)
                          </span>
                          <span className="client-chevron-icon">
                            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="client-accordion-body animate-fade-in">
                          <div className="client-timeline-container">
                            <div className="client-timeline-months-header">
                              {['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'].map(m => (
                                <span key={m} className="timeline-month-label">{m}</span>
                              ))}
                            </div>
                            <div className="client-timeline-grid">
                              {['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'].map((mStr, idx) => {
                                const mTasks = client.tasks[idx] || [];
                                return (
                                  <div key={mStr} className={`timeline-grid-cell ${mTasks.length > 0 ? 'has-events' : ''}`}>
                                    {mTasks.map((t, tIdx) => {
                                      const bg = t.status === 'completed' ? '#22c55e' : t.status === 'skipped' ? '#f59e0b' : '#94a3b8';
                                      return (
                                        <span 
                                          key={tIdx}
                                          className="timeline-badge-pill"
                                          style={{ backgroundColor: bg }}
                                          title={`${mStr} · ${t.name} · ${t.status === 'completed' ? 'Completada' : t.status === 'skipped' ? 'Omitida' : 'Pendiente'}`}
                                        >
                                          {t.name.length > 12 ? t.name.substring(0, 10) + '…' : t.name}
                                        </span>
                                      );
                                    })}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="estadisticas-container animate-fade-in">
      <div className="estadisticas-header">
        <BarChart2 size={28} color="#6366f1"/>
        <h1>Gráficos y Estadísticas</h1>
      </div>

      {/* Section Tabs */}
      <div className="estadisticas-tabs">
        {sections.map(sec => {
          const Icon = sec.icon;
          return (
            <button 
              key={sec.id}
              className={`est-tab ${activeSection === sec.id ? 'active' : ''}`}
              style={activeSection === sec.id ? {borderColor: sec.color, color: sec.color} : {}}
              onClick={() => setActiveSection(sec.id)}
            >
              <Icon size={18}/>
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="estadisticas-content">
        {activeSection === 'aquapp' && renderAquappStats()}
        {activeSection === 'avisomap' && renderAvisomapStats()}
        {activeSection === 'workapp' && renderWorkappStats()}
        {activeSection === 'tareas' && renderTareasStats()}
      </div>

      {tableTooltip.visible && createPortal(
        <div style={{
          position: 'fixed',
          top: tableTooltip.y - 40,
          left: tableTooltip.x + 15,
          background: '#222',
          color: 'white',
          padding: '6px 10px',
          borderRadius: '6px',
          fontSize: '0.85rem',
          pointerEvents: 'none',
          zIndex: 99999,
          boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
          whiteSpace: 'nowrap', fontSize: window.innerWidth <= 768 ? '0.75rem' : '0.85rem'
        }}>
          {tableTooltip.text}
        </div>,
        document.body
      )}
    </div>
  );
};

export default Estadisticas;









