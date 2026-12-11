import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Droplet, MapPin, Briefcase, CalendarCheck, ChevronRight, ChevronLeft,
  FlaskConical, Settings, Search, User, X, Navigation,
  Calculator, BookOpen, Calendar, BarChart2, Factory
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { openMapsForClient } from '../utils/navigation';
import './Dashboard.css';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const RING_CIRCUMFERENCE = 131.95;

const parseDateForSort = (fechaStr) => {
  if (!fechaStr) return new Date(0);
  if (fechaStr.includes('T')) return new Date(fechaStr);
  if (fechaStr.includes('/')) {
    const [d, m, y] = fechaStr.split('/');
    return new Date(y, m - 1, d);
  }
  return new Date(fechaStr);
};

const formatDatePretty = (fechaStr) => {
  if (!fechaStr) return '';
  const d = parseDateForSort(fechaStr);
  if (isNaN(d.getTime())) return fechaStr;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const parseTimeToHours = (t) => {
  if (!t) return 0;
  if (!String(t).includes(':')) return parseFloat(t) || 0;
  const parts = String(t).split(':');
  return (parseInt(parts[0], 10) || 0) + (parseInt(parts[1], 10) || 0) / 60;
};

const isInMonth = (fechaStr, year, month) => {
  if (!fechaStr) return false;
  const d = parseDateForSort(fechaStr);
  if (isNaN(d.getTime())) return false;
  return d.getFullYear() === year && d.getMonth() === month;
};

const buildSparkBuckets = (items, year, month, bucketCount = 10) => {
  if (!items.length) return [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const buckets = Array(bucketCount).fill(0);
  items.forEach(item => {
    const d = parseDateForSort(item.fecha);
    if (!isNaN(d.getTime())) {
      const day = d.getDate();
      const idx = Math.min(bucketCount - 1, Math.floor(((day - 1) / daysInMonth) * bucketCount));
      buckets[idx]++;
    }
  });
  return buckets;
};

const calcDelta = (curr, prev) => (curr === 0 && prev === 0 ? null : curr - prev);

const buildSparkPaths = (vals) => {
  if (!vals || vals.length === 0) return { line: '', fill: '' };
  const max = Math.max(...vals, 1);
  const step = 120 / (vals.length - 1 || 1);
  const line = vals
    .map((n, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(28 - (n / max) * 20).toFixed(1)}`)
    .join(' ');
  return { line, fill: `${line} L120,32 L0,32 Z` };
};

const getPillMeta = (delta) => {
  if (delta === null || delta === undefined) return { cls: 'flat', text: '—', title: 'Sin datos respecto al mes anterior' };
  if (delta > 0) return { cls: 'up', text: `↑ ${delta}`, title: `↑ ${delta} respecto al mes anterior` };
  if (delta < 0) return { cls: 'down', text: `↓ ${Math.abs(delta)}`, title: `↓ ${Math.abs(delta)} respecto al mes anterior` };
  return { cls: 'flat', text: '= 0', title: 'Sin cambio respecto al mes anterior' };
};

const Dashboard = () => {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [monthStats, setMonthStats] = useState(null);

  // Buscador rápido de clientes
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientDetails, setClientDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [expandedYears, setExpandedYears] = useState({});
  const searchInputRef = useRef(null);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent);
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  // Atajo Ctrl+K / ⌘K para enfocar el buscador y Escape para limpiar
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Búsqueda rápida de clientes (con fallback offline)
  useEffect(() => {
    const searchClientes = async () => {
      const q = searchQuery.trim();
      if (!q || q.length < 2) {
        setSearchResults([]);
        return;
      }
      setIsSearching(true);
      try {
        if (navigator.onLine) {
          const { data, error } = await supabase
            .from('clientes')
            .select('id, name, address, contact')
            .ilike('name', `%${q}%`)
            .limit(6);
          if (!error && data) {
            setSearchResults(data);
            setIsSearching(false);
            return;
          }
        }
      } catch {}

      try {
        const rawFull = localStorage.getItem('offline_cache_clientes_full') || localStorage.getItem('offline_cache_clientes');
        if (rawFull) {
          const cached = JSON.parse(rawFull);
          const filtered = cached
            .filter(c => (c.name || '').toLowerCase().includes(q.toLowerCase()))
            .slice(0, 6);
          setSearchResults(filtered);
        } else {
          setSearchResults([]);
        }
      } catch {
        setSearchResults([]);
      }
      setIsSearching(false);
    };

    const timer = setTimeout(searchClientes, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectClient = async (cliente) => {
    setSelectedClient(cliente);
    setSearchQuery('');
    setSearchResults([]);
    setLoadingDetails(true);

    try {
      const [muestrasRes, tratRes] = await Promise.all([
        supabase.from('aquapp_muestras').select('fecha').eq('cliente_id', cliente.id),
        supabase.from('aquapp_tratamientos').select('*').eq('cliente_id', cliente.id).order('fecha', { ascending: false }).limit(3)
      ]);

      let resumenMuestras = [];
      if (muestrasRes.data) {
        const conteoMap = new Map();

        muestrasRes.data.forEach(m => {
          const d = parseDateForSort(m.fecha);
          if (!isNaN(d.getTime())) {
            const year = d.getFullYear().toString();
            const sortKey = `${year}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const label = MONTH_NAMES[d.getMonth()];

            if (!conteoMap.has(year)) {
              conteoMap.set(year, new Map());
            }

            const yearMap = conteoMap.get(year);
            if (!yearMap.has(sortKey)) {
              yearMap.set(sortKey, { label, count: 0, sortKey });
            }
            yearMap.get(sortKey).count++;
          }
        });

        const yearsSorted = Array.from(conteoMap.keys()).sort((a, b) => b.localeCompare(a));
        resumenMuestras = yearsSorted.map(year => {
          const months = Array.from(conteoMap.get(year).values()).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
          return { year, months };
        });
      }

      setExpandedYears({});
      setClientDetails({
        muestrasResumen: resumenMuestras,
        tratamientos: tratRes.data || []
      });
    } catch {
      setClientDetails({ muestrasResumen: [], tratamientos: [] });
    }
    setLoadingDetails(false);
  };

  const fetchMonthStats = useCallback(async (year, month) => {
    try {
      const [tratRes, muestrasRes, avisosRes, jornadasRes, tareasRes] = await Promise.all([
        supabase.from('aquapp_tratamientos').select('fecha, motivo'),
        supabase.from('aquapp_muestras').select('fecha, tipo_muestra'),
        supabase.from('avisomap_avisos').select('fecha'),
        supabase.from('workapp_jornadas').select('fecha, horas_calculadas, horas_extras'),
        supabase.from('tareas_programadas').select('mes, año, tareas_json'),
      ]);

      const prevYear = month === 0 ? year - 1 : year;
      const prevMonth = month === 0 ? 11 : month - 1;

      const isTorreMuestra = (r) => (r.tipo_muestra || '').trim().toLowerCase() === 'torre';

      const allTrat = (tratRes.data || []).filter(r => (r.motivo || '').toLowerCase() !== 'companero');
      const allMuestrasRaw = muestrasRes.data || [];
      const allTorres = allMuestrasRaw.filter(isTorreMuestra);
      const allMuestras = allMuestrasRaw.filter(r => !isTorreMuestra(r));
      const allAvisos = avisosRes.data || [];

      const trat = allTrat.filter(r => isInMonth(r.fecha, year, month));
      const prevTrat = allTrat.filter(r => isInMonth(r.fecha, prevYear, prevMonth));

      const muestras = allMuestras.filter(r => isInMonth(r.fecha, year, month));
      const prevMuestras = allMuestras.filter(r => isInMonth(r.fecha, prevYear, prevMonth));

      const torres = allTorres.filter(r => isInMonth(r.fecha, year, month));
      const prevTorres = allTorres.filter(r => isInMonth(r.fecha, prevYear, prevMonth));

      const avisos = allAvisos.filter(r => isInMonth(r.fecha, year, month));
      const prevAvisos = allAvisos.filter(r => isInMonth(r.fecha, prevYear, prevMonth));

      const jornadas = (jornadasRes.data || []).filter(r => isInMonth(r.fecha, year, month));

      let totalHoras = 0;
      let totalExtras = 0;
      jornadas.forEach(j => {
        totalHoras += parseTimeToHours(j.horas_calculadas);
        totalExtras += parseTimeToHours(j.horas_extras);
      });

      const monthName = MONTH_NAMES[month];
      let tareasTotal = 0;
      let tareasCompletadas = 0;
      (tareasRes.data || []).forEach(row => {
        const rowMes = (row.mes || '').trim().toLowerCase();
        const targetMes = monthName.toLowerCase();
        const matchMes = rowMes === targetMes;
        const matchAno = !row.año || String(row.año).trim() === String(year);
        if (matchMes && matchAno) {
          let tasks = [];
          try { tasks = typeof row.tareas_json === 'string' ? JSON.parse(row.tareas_json) : (row.tareas_json || []); } catch {}
          tasks.forEach(t => {
            tareasTotal++;
            if (t.status === 'completed' || t.status === 'skipped') {
              tareasCompletadas++;
            }
          });
        }
      });
      const tareasPct = tareasTotal > 0 ? Math.round((tareasCompletadas / tareasTotal) * 100) : 0;

      setMonthStats({
        muestras: muestras.length,
        muestrasDelta: calcDelta(muestras.length, prevMuestras.length),
        muestrasSpark: buildSparkBuckets(muestras, year, month),
        torres: torres.length,
        torresDelta: calcDelta(torres.length, prevTorres.length),
        torresSpark: buildSparkBuckets(torres, year, month),
        tratamientos: trat.length,
        tratamientosDelta: calcDelta(trat.length, prevTrat.length),
        tratamientosSpark: buildSparkBuckets(trat, year, month),
        avisos: avisos.length,
        avisosDelta: calcDelta(avisos.length, prevAvisos.length),
        avisosSpark: buildSparkBuckets(avisos, year, month),
        jornadasDias: jornadas.length,
        totalHoras: totalHoras.toFixed(1),
        totalExtras: totalExtras.toFixed(1),
        importe: (totalExtras * 11).toFixed(0),
        tareasPct,
        tareasCompletadas,
        tareasTotal,
      });
    } catch (e) {
      console.error('Error fetching month stats', e);
    }
  }, []);

  useEffect(() => {
    fetchMonthStats(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, fetchMonthStats]);

  const prevMonth = () => {
    if (selectedMonth === 0) { setSelectedMonth(11); setSelectedYear(y => y - 1); }
    else setSelectedMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (selectedMonth === 11) { setSelectedMonth(0); setSelectedYear(y => y + 1); }
    else setSelectedMonth(m => m + 1);
  };
  const goToday = () => {
    const today = new Date();
    setSelectedYear(today.getFullYear());
    setSelectedMonth(today.getMonth());
  };

  const handleCardKeyDown = (e, path) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigate(path);
    }
  };

  const metricCards = [
    {
      id: 'muestras',
      label: 'Muestras',
      caption: 'Recogida y analíticas de agua',
      value: monthStats ? monthStats.muestras : null,
      delta: monthStats ? monthStats.muestrasDelta : null,
      spark: monthStats ? monthStats.muestrasSpark : [],
      icon: <Droplet size={18} strokeWidth={2} />,
      path: '/muestras',
      accentVar: 'var(--b-muestras)',
      delay: '.02s'
    },
    {
      id: 'torres',
      label: 'Torres',
      caption: 'Control mensual de torres',
      value: monthStats ? monthStats.torres : null,
      delta: monthStats ? monthStats.torresDelta : null,
      spark: monthStats ? monthStats.torresSpark : [],
      icon: <Factory size={18} strokeWidth={2} />,
      path: '/torres',
      accentVar: 'var(--b-torres)',
      delay: '.04s'
    },
    {
      id: 'tratamientos',
      label: 'Tratamientos',
      caption: 'Desinfección y limpiezas',
      value: monthStats ? monthStats.tratamientos : null,
      delta: monthStats ? monthStats.tratamientosDelta : null,
      spark: monthStats ? monthStats.tratamientosSpark : [],
      icon: <FlaskConical size={18} strokeWidth={2} />,
      path: '/tratamientos',
      accentVar: 'var(--b-trat)',
      delay: '.06s'
    },
    {
      id: 'avisomap',
      label: 'Avisos Mapfre',
      caption: 'Avisos de control de plagas',
      value: monthStats ? monthStats.avisos : null,
      delta: monthStats ? monthStats.avisosDelta : null,
      spark: monthStats ? monthStats.avisosSpark : [],
      icon: <MapPin size={18} strokeWidth={2} />,
      path: '/avisomap',
      accentVar: 'var(--b-avisos)',
      delay: '.08s'
    }
  ];

  const toolTiles = [
    {
      id: 'calculadora',
      title: 'Calculadora Técnica',
      subtitle: 'Cloro, neutralización y conversor',
      icon: <Calculator size={16} strokeWidth={2} />,
      path: '/calculadora',
      accentVar: 'var(--b-muestras)',
      delay: '.17s',
      public: true
    },
    {
      id: 'catalogo',
      title: 'Productos',
      subtitle: 'Catálogo, fichas y registros',
      icon: <BookOpen size={16} strokeWidth={2} />,
      path: '/catalogo',
      accentVar: 'var(--b-trat)',
      delay: '.20s',
      public: false
    },
    {
      id: 'calendario',
      title: 'Calendario Global',
      subtitle: 'Agenda y actividad por día',
      icon: <Calendar size={16} strokeWidth={2} />,
      path: '/calendario',
      accentVar: 'var(--b-avisos)',
      delay: '.23s',
      public: true
    },
    {
      id: 'estadisticas',
      title: 'Estadísticas',
      subtitle: 'Gráficas y métricas anuales',
      icon: <BarChart2 size={16} strokeWidth={2} />,
      path: '/estadisticas',
      accentVar: 'var(--b-tareas)',
      delay: '.26s',
      public: false
    }
  ];

  const visibleTiles = isAdmin ? toolTiles : toolTiles.filter(t => t.public);
  const tareasPct = monthStats ? monthStats.tareasPct : 0;
  const ringOffset = (RING_CIRCUMFERENCE * (1 - tareasPct / 100)).toFixed(2);

  return (
    <div className="bento-dashboard animate-fade-in">
      {/* Cabecera Bento */}
      <header className="bento-topbar">
        <div className="bento-monthseg">
          <button
            type="button"
            className="bento-iconbtn"
            onClick={prevMonth}
            aria-label="Mes anterior"
            title="Mes anterior"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="bento-mlabel">{MONTH_NAMES[selectedMonth]} {selectedYear}</span>
          <button
            type="button"
            className="bento-iconbtn"
            onClick={nextMonth}
            aria-label="Mes siguiente"
            title="Mes siguiente"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {!isCurrentMonth && (
          <button type="button" className="bento-btn-today" onClick={goToday}>
            Hoy
          </button>
        )}

        <div className="bento-search-wrap">
          <div className="bento-search">
            <Search size={15} className="bento-search-ic" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Buscar cliente o ruta…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bento-search-input"
              aria-label="Buscar cliente"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="bento-search-clear"
                title="Limpiar búsqueda"
                aria-label="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            ) : (
              <kbd className="bento-kbd">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            )}
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="dash-search-dropdown bento-search-dropdown">
              {isSearching ? (
                <div className="bento-search-empty">Buscando...</div>
              ) : searchResults.length === 0 ? (
                <div className="bento-search-empty">No se encontraron clientes</div>
              ) : (
                searchResults.map(c => (
                  <div
                    key={c.id}
                    onClick={() => handleSelectClient(c)}
                    className="dash-search-result-row"
                  >
                    <div className="bento-search-row-left">
                      <User size={16} className="bento-search-user-ic" />
                      <span className="bento-search-name">{c.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openMapsForClient(c.name, c.address);
                      }}
                      className="dash-search-maps-btn"
                      title={`Cómo llegar a ${c.name} en Google Maps`}
                    >
                      <Navigation size={13} /> Cómo llegar
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('/gestor')}
            className="bento-iconbtn bento-settings-btn"
            title="Gestor Global (Avanzado)"
            aria-label="Gestor Global"
          >
            <Settings size={17} />
          </button>
        )}
      </header>

      {/* Rejilla Bento */}
      <section className="bento-grid">
        {/* Fila 1: 4 tarjetas métricas con sparkline */}
        {metricCards.map(card => {
          const { line, fill } = buildSparkPaths(card.spark);
          const pill = monthStats ? getPillMeta(card.delta) : { cls: 'flat', text: '...', title: '' };
          const isEmpty = monthStats && card.spark.length === 0;

          return (
            <article
              key={card.id}
              className={`bento-card bento-metric ${isEmpty ? 'is-empty' : ''}`}
              style={{ '--c': card.accentVar, '--d': card.delay }}
              onClick={() => navigate(card.path)}
              onKeyDown={(e) => handleCardKeyDown(e, card.path)}
              role="button"
              tabIndex={0}
            >
              <div className="bento-card-top">
                <span className="bento-chip">{card.icon}</span>
                <span className="bento-card-title">{card.label}</span>
              </div>

              <div className="bento-value-row">
                <div className="bento-value">{card.value !== null ? card.value : '—'}</div>
                <span className={`bento-pill ${pill.cls}`} title={pill.title}>{pill.text}</span>
              </div>

              <svg className="bento-spark" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true">
                {fill && <path className="bento-spark-fill" d={fill} />}
                {line && <path className="bento-spark-line" d={line} />}
                <line className="bento-spark-base" x1="0" y1="30" x2="120" y2="30" />
              </svg>

              <div className="bento-caption">{card.caption}</div>
            </article>
          );
        })}

        {/* Fila 2: Tareas (mismo tamaño que KPI) + Workapp · Jornada (ancha) */}
        {isAdmin && (
          <>
            <article
              className="bento-card bento-metric bento-tareas-card"
              style={{ '--c': 'var(--b-tareas)', '--d': '.11s' }}
              onClick={() => navigate('/tareas')}
              onKeyDown={(e) => handleCardKeyDown(e, '/tareas')}
              role="button"
              tabIndex={0}
            >
              <div className="bento-card-top">
                <span className="bento-chip"><CalendarCheck size={18} strokeWidth={2} /></span>
                <span className="bento-card-title">Tareas</span>
              </div>
              <div className="bento-tareas-body">
                <div className="bento-grow">
                  <div className="bento-value">
                    {monthStats ? monthStats.tareasCompletadas : '—'}
                  </div>
                </div>
                <div className="bento-ringwrap" aria-label={`Progreso de tareas: ${tareasPct}%`}>
                  <svg viewBox="0 0 52 52">
                    <circle className="bento-ring-tr" cx="26" cy="26" r="21" />
                    <circle
                      className="bento-ring-fg"
                      cx="26"
                      cy="26"
                      r="21"
                      style={{ strokeDashoffset: ringOffset }}
                    />
                  </svg>
                  <b className="bento-ring-txt">{monthStats ? `${tareasPct}%` : '—'}</b>
                </div>
              </div>
              <div className="bento-caption">
                {monthStats ? `de ${monthStats.tareasTotal} completadas` : 'Visitas mensuales'}
              </div>
            </article>

            <article
              className="bento-card bento-jornada"
              style={{ '--c': 'var(--b-work)', '--d': '.14s' }}
              onClick={() => navigate('/workapp')}
              onKeyDown={(e) => handleCardKeyDown(e, '/workapp')}
              role="button"
              tabIndex={0}
            >
              <div className="bento-card-top">
                <span className="bento-chip"><Briefcase size={18} strokeWidth={2} /></span>
                <span className="bento-card-title">Workapp · Jornada</span>
                <span className="bento-pill accent">
                  {monthStats
                    ? `${monthStats.jornadasDias} ${monthStats.jornadasDias === 1 ? 'día' : 'días'}`
                    : '—'}
                </span>
              </div>
              <div className="bento-stats">
                <div className="bento-stat">
                  <b>{monthStats ? `${monthStats.totalHoras}h` : '—'}</b>
                  <span>Trabajadas</span>
                </div>
                <div className="bento-stat">
                  <b>{monthStats ? `+${monthStats.totalExtras}h` : '—'}</b>
                  <span>Horas extras</span>
                </div>
                <div className="bento-stat">
                  <b>{monthStats ? `${monthStats.importe}€` : '—'}</b>
                  <span>Importe extras</span>
                </div>
              </div>
            </article>
          </>
        )}

        {/* Fila 3: Accesos a herramientas */}
        {visibleTiles.map(tile => (
          <button
            key={tile.id}
            type="button"
            className={`bento-tile ${!isAdmin ? 'bento-tile-half' : ''}`}
            style={{ '--c': tile.accentVar, '--d': tile.delay }}
            onClick={() => navigate(tile.path)}
          >
            <span className="bento-chip">{tile.icon}</span>
            <span className="bento-tile-txt">
              <b>{tile.title}</b>
              <span>{tile.subtitle}</span>
            </span>
            <span className="bento-chev"><ChevronRight size={15} /></span>
          </button>
        ))}
      </section>

      {/* Modal Ficha Rápida de Cliente */}
      {selectedClient && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            backgroundColor: 'var(--bg-modal-overlay)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 10000, padding: '20px'
          }}
          onClick={() => setSelectedClient(null)}
        >
          <div
            style={{
              background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '600px',
              maxHeight: '85vh', overflowY: 'auto', boxShadow: 'var(--shadow-xl)',
              border: '1px solid var(--border)',
              display: 'flex', flexDirection: 'column'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div
              style={{
                padding: '24px', borderBottom: '1px solid var(--border)', display: 'flex',
                justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0,
                background: 'var(--bg-card)', zIndex: 10, borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <User size={22} color="var(--accent-aquapp)" />
                  {selectedClient.name}
                </h2>
                <button
                  type="button"
                  onClick={() => openMapsForClient(selectedClient.name, selectedClient.address)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    background: 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)',
                    color: '#ffffff',
                    borderRadius: '999px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(14, 165, 233, 0.35)'
                  }}
                  title={`Iniciar ruta hacia ${selectedClient.name} en Google Maps o Waze`}
                >
                  <Navigation size={14} /> Cómo llegar
                </button>
              </div>
              <button onClick={() => setSelectedClient(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={24} /></button>
            </div>

            <div style={{ padding: '24px' }}>
              {loadingDetails ? (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 0' }}>Cargando ficha...</div>
              ) : clientDetails && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}><Droplet size={16} color="var(--accent-aquapp)" /> Últimos Tratamientos</h3>
                    {clientDetails.tratamientos.length === 0 ? <p style={{ color: 'var(--text-faint)', fontSize: '0.9rem', margin: 0 }}>No hay tratamientos recientes.</p> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {clientDetails.tratamientos.map(t => (
                          <div key={t.id} style={{ background: 'var(--bg-card-hover)', padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', fontSize: '0.9rem' }}>
                            <strong style={{ color: 'var(--text-main)' }}>{formatDatePretty(t.fecha)}</strong> - <span style={{ color: 'var(--text-secondary)' }}>{(t.tipo_tratamiento || '').replace(/_/g, ' ')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}><Droplet size={16} color="var(--accent-avisomap)" /> Resumen de Muestras</h3>
                    {clientDetails.muestrasResumen.length === 0 ? <p style={{ color: 'var(--text-faint)', fontSize: '0.9rem', margin: 0 }}>No hay muestras registradas.</p> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {clientDetails.muestrasResumen.map((yearGroup) => {
                          const isExpanded = expandedYears[yearGroup.year];
                          return (
                            <div key={yearGroup.year} style={{ background: 'var(--bg-card-hover)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                              <div
                                onClick={() => setExpandedYears(prev => ({ ...prev, [yearGroup.year]: !prev[yearGroup.year] }))}
                                style={{
                                  padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                  cursor: 'pointer', background: isExpanded ? 'var(--bg-main)' : 'transparent', transition: 'background 0.2s'
                                }}
                              >
                                <strong style={{ color: 'var(--text-main)' }}>Año {yearGroup.year}</strong>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                  {yearGroup.months.reduce((acc, curr) => acc + curr.count, 0)} muestras
                                  <ChevronRight size={18} style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                                </span>
                              </div>

                              {isExpanded && (
                                <div style={{ padding: '0 16px 12px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                  {yearGroup.months.map((m, idx) => (
                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderTop: idx === 0 ? 'none' : '1px solid var(--border)' }}>
                                      <span style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>{m.label}</span>
                                      <span style={{ background: 'var(--color-success-border)', color: '#0F172A', padding: '4px 10px', borderRadius: 'var(--radius-pill)', fontWeight: 'bold', fontSize: '0.85rem' }}>
                                        {m.count} {m.count === 1 ? 'muestra' : 'muestras'}
                                      </span>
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
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
