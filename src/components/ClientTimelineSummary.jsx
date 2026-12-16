import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Search, Calendar, Filter, X, Moon, Sun } from 'lucide-react';

export const TIMELINE_TYPES = [
  { id: 'Hipercloracion', label: 'Hipercloración', short: 'Hi', color: '#a855f7', textColor: '#a855f7', cssVar: 'var(--t-hiper)' },
  { id: 'Choque', label: 'Choque', short: 'Ch', color: '#f43f5e', textColor: '#f43f5e', cssVar: 'var(--t-choque)' },
  { id: 'LimpTorres', label: 'L. Torres', short: 'To', color: '#3b82f6', textColor: '#3b82f6', cssVar: 'var(--t-torres)' },
  { id: 'LimpDep', label: 'L. Depósitos', short: 'De', color: '#10b981', textColor: '#059669', cssVar: 'var(--t-depositos)' },
  { id: 'Estandar', label: 'M. Estándar', short: 'Es', color: '#eab308', textColor: '#a16207', cssVar: 'var(--t-estandar)' },
  { id: 'Torre', label: 'M. Torre', short: 'Mt', color: '#f97316', textColor: '#ea580c', cssVar: 'var(--t-torre)' },
  { id: 'Piscina/Jacuzzi', label: 'M. Piscina/Jac.', short: 'Pi', color: '#06b6d4', textColor: '#0891b2', cssVar: 'var(--t-piscina)' }
];

const TYPE_MAP = TIMELINE_TYPES.reduce((acc, t) => {
  acc[t.id] = t;
  return acc;
}, {});

const MONTHS_HEADER = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const MONTHS_SHORT_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const formatShortDate = (ev) => {
  const d = String(ev.day || 1).padStart(2, '0');
  const m = MONTHS_SHORT_ES[ev.monthIdx] || '';
  return `${d} ${m}`;
};

const formatFullDate = (ev, fallbackYear) => {
  const d = String(ev.day || 1).padStart(2, '0');
  const m = MONTHS_SHORT_ES[ev.monthIdx] || '';
  const y = ev.year || fallbackYear || '';
  return `${d} ${m} ${y}`.trim();
};

const ClientTimelineSummary = ({
  clients = [],
  selectedYear,
  availableYears = [],
  onYearChange
}) => {
  const [viewMode, setViewMode] = useState('chips'); // 'chips' | 'heatmap'
  const [activeTypeFilter, setActiveTypeFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedClient, setExpandedClient] = useState(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [tooltip, setTooltip] = useState(null); // { x, y, typeObj, events }
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  });

  useEffect(() => {
    setExpandedClient(null);
    setTooltip(null);
  }, [selectedYear]);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    document.documentElement.setAttribute('data-theme', nextDark ? 'dark' : 'light');
    try {
      localStorage.setItem('agendapp-theme', nextDark ? 'dark' : 'light');
    } catch (e) {}
    setIsDark(nextDark);
  };

  const now = new Date();
  const isCurrentYear = String(selectedYear) === String(now.getFullYear());
  const currentMonthIdx = now.getMonth();

  const toggleTypeFilter = (typeId) => {
    setActiveTypeFilter(prev => (prev === typeId ? null : typeId));
    setTooltip(null);
  };

  // Filtrar clientes por búsqueda y tipo seleccionado
  const visibleClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients
      .filter(client => {
        if (q) {
          const nameMatch = (client.name || '').toLowerCase().includes(q);
          const subMatch = (client.subtitle || '').toLowerCase().includes(q);
          if (!nameMatch && !subMatch) return false;
        }
        const events = client.events || [];
        if (events.length === 0) return false;
        if (activeTypeFilter) {
          return events.some(ev => ev.type === activeTypeFilter);
        }
        return true;
      })
      .map(client => {
        const filteredEvents = activeTypeFilter
          ? (client.events || []).filter(ev => ev.type === activeTypeFilter)
          : (client.events || []);
        return {
          ...client,
          visibleTotal: filteredEvents.length,
          filteredEvents
        };
      });
  }, [clients, searchQuery, activeTypeFilter]);

  // Totales globales para el footer
  const globalTotals = useMemo(() => {
    const counts = {};
    TIMELINE_TYPES.forEach(t => {
      counts[t.id] = 0;
    });
    let total = 0;
    visibleClients.forEach(c => {
      c.filteredEvents.forEach(ev => {
        if (counts[ev.type] !== undefined) {
          counts[ev.type]++;
        }
        total++;
      });
    });
    return { total, counts };
  }, [visibleClients]);

  const computeTooltipPos = (clientX, clientY) => {
    const offset = 14;
    const estWidth = 230;
    const estHeight = 96;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = clientX + offset;
    let y = clientY + offset;
    if (x + estWidth > vw - 12) {
      x = Math.max(12, clientX - estWidth - offset);
    }
    if (y + estHeight > vh - 12) {
      y = Math.max(12, clientY - estHeight - offset);
    }
    return { x, y };
  };

  const handleChipEnter = (e, typeObj, events) => {
    const pos = computeTooltipPos(e.clientX, e.clientY);
    setTooltip({ ...pos, typeObj, events });
  };

  const handleChipMove = (e) => {
    if (!tooltip) return;
    const pos = computeTooltipPos(e.clientX, e.clientY);
    setTooltip(prev => (prev ? { ...prev, ...pos } : null));
  };

  const handleChipFocus = (e, typeObj, events) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = computeTooltipPos(rect.left + rect.width / 2, rect.bottom);
    setTooltip({ ...pos, typeObj, events });
  };

  const handleChipLeave = () => {
    setTooltip(null);
  };

  const toggleExpandClient = (clientName) => {
    setExpandedClient(prev => (prev === clientName ? null : clientName));
  };

  const activeFilterObj = activeTypeFilter ? TYPE_MAP[activeTypeFilter] : null;

  return (
    <section className="tl-root" aria-label="Resumen anual por cliente">
      {/* Cabecera del módulo */}
      <div className="tl-header">
        <div className="tl-header-titles">
          <h2>Estadísticas · Resumen anual</h2>
          <p>
            Actividad por cliente — {selectedYear} · {visibleClients.length}{' '}
            {visibleClients.length === 1 ? 'cliente activo' : 'clientes activos'}
          </p>
        </div>

        <div className="tl-header-controls">
          {/* Buscador rápido */}
          <div className="tl-search-box">
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              placeholder="Buscar cliente..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar cliente en resumen anual"
            />
            {searchQuery && (
              <button
                type="button"
                className="tl-clear-input-btn"
                onClick={() => setSearchQuery('')}
                title="Limpiar búsqueda"
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Selector de año */}
          <div className="tl-year-select-wrap" title="Año de análisis">
            <Calendar size={14} color="var(--text-muted)" />
            <select
              value={selectedYear}
              onChange={(e) => onYearChange && onYearChange(e.target.value)}
              aria-label="Seleccionar año"
            >
              {availableYears.map(y => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>

          {/* Toggle Chips | Heatmap */}
          <div className="tl-segmented-toggle" role="group" aria-label="Modo de visualización">
            <button
              type="button"
              className={`tl-seg-btn ${viewMode === 'chips' ? 'active' : ''}`}
              aria-pressed={viewMode === 'chips'}
              onClick={() => setViewMode('chips')}
            >
              Chips
            </button>
            <button
              type="button"
              className={`tl-seg-btn ${viewMode === 'heatmap' ? 'active' : ''}`}
              aria-pressed={viewMode === 'heatmap'}
              onClick={() => setViewMode('heatmap')}
            >
              Heatmap
            </button>
          </div>

          {/* Botón tema oscuro/claro */}
          <button
            type="button"
            className="tl-theme-btn"
            onClick={handleToggleTheme}
            title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>

      {/* Leyenda / Filtros por tipo */}
      <div className="tl-legend-card">
        <div className="tl-legend-mobile-bar">
          <button
            type="button"
            className={`tl-mobile-filter-btn ${activeTypeFilter ? 'has-filter' : ''}`}
            onClick={() => setMobileFilterOpen(prev => !prev)}
            aria-expanded={mobileFilterOpen}
          >
            <Filter size={14} />
            <span>
              {activeFilterObj ? `Filtrado: ${activeFilterObj.label}` : 'Filtrar'}
            </span>
          </button>
          {activeTypeFilter && (
            <button
              type="button"
              className="tl-mobile-clear-btn"
              onClick={() => setActiveTypeFilter(null)}
            >
              Quitar filtro
            </button>
          )}
        </div>

        <div className={`tl-legend-items ${mobileFilterOpen ? 'mobile-open' : ''}`}>
          {TIMELINE_TYPES.map(t => {
            const isActive = activeTypeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`tl-legend-pill ${isActive ? 'active' : ''}`}
                aria-pressed={isActive}
                style={{
                  '--chip-color': t.color,
                  '--chip-text': t.textColor
                }}
                onClick={() => toggleTypeFilter(t.id)}
              >
                <span className="tl-legend-dot" style={{ backgroundColor: t.cssVar }} />
                <span>{t.label}</span>
              </button>
            );
          })}

          <span className="tl-legend-hint">
            {activeTypeFilter
              ? 'Filtrado · clic de nuevo para quitar'
              : 'Clic en un tipo para filtrar'}
          </span>
        </div>
      </div>

      {/* Tabla Línea de Tiempo Anual */}
      <div className="tl-table-card">
        {visibleClients.length === 0 ? (
          <div className="tl-empty-state">
            <p className="tl-empty-title">
              No hay clientes con actividad registrada en {selectedYear}
            </p>
            <p className="tl-empty-sub">
              {searchQuery || activeTypeFilter
                ? 'Prueba a limpiar el buscador o quitar el filtro de tratamiento.'
                : 'Los clientes sin tratamientos en este año se ocultan automáticamente.'}
            </p>
          </div>
        ) : (
          <div className="tl-table-wrapper">
            <div className="tl-table-inner">
              {/* Línea vertical HOY sobre el mes actual */}
              {isCurrentYear && (
                <div className="tl-today-overlay" aria-hidden="true">
                  <div
                    className="tl-today-col-marker"
                    style={{ gridColumn: currentMonthIdx + 2 }}
                  >
                    <span className="tl-today-tag">HOY</span>
                    <div className="tl-today-line" />
                  </div>
                </div>
              )}

              {/* Cabecera de columnas */}
              <div className="tl-grid-row tl-grid-header">
                <div className="tl-head-client">CLIENTE</div>
                {MONTHS_HEADER.map((m, idx) => (
                  <div
                    key={m}
                    className={`tl-head-month ${isCurrentYear && idx === currentMonthIdx ? 'is-today' : ''}`}
                  >
                    {m}
                  </div>
                ))}
                <div className="tl-head-total" title="Total del año">Σ</div>
              </div>

              {/* Filas por cliente */}
              <div className="tl-rows-body">
                {visibleClients.map(client => {
                  const isExpanded = expandedClient === client.name;

                  return (
                    <div
                      key={client.name}
                      className={`tl-client-block ${isExpanded ? 'is-expanded' : ''}`}
                    >
                      <div
                        className="tl-grid-row tl-client-row"
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpandClient(client.name)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleExpandClient(client.name);
                          }
                        }}
                      >
                        {/* Columna 1: Cliente */}
                        <div className="tl-client-cell">
                          <ChevronRight size={15} className="tl-chevron" />
                          <div className="tl-client-text-wrap">
                            <span className="tl-client-name" title={client.name}>
                              {client.name}
                            </span>
                            {client.subtitle && (
                              <span className="tl-client-sub" title={client.subtitle}>
                                {client.subtitle}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Columnas 2-13: Meses ENE-DIC */}
                        {MONTHS_HEADER.map((mLabel, mIdx) => {
                          const rawMonthEvents = client.months?.[mIdx] || [];
                          const hasMonthEvents = rawMonthEvents.length > 0;

                          // Agrupar eventos del mismo tipo en el mes preservando orden
                          const groupedByType = [];
                          const seenMap = new Map();
                          rawMonthEvents.forEach(ev => {
                            if (!seenMap.has(ev.type)) {
                              const entry = { type: ev.type, items: [ev] };
                              seenMap.set(ev.type, entry);
                              groupedByType.push(entry);
                            } else {
                              seenMap.get(ev.type).items.push(ev);
                            }
                          });

                          return (
                            <div
                              key={`${client.name}-${mLabel}`}
                              className={`tl-month-cell ${viewMode === 'heatmap' ? 'mode-heatmap' : 'mode-chips'}`}
                            >
                              {!hasMonthEvents ? (
                                <span className="tl-empty-dot" aria-hidden="true" />
                              ) : viewMode === 'heatmap' ? (
                                rawMonthEvents.map((ev, idx) => {
                                  const tObj = TYPE_MAP[ev.type] || TIMELINE_TYPES[4];
                                  const isDimmed = Boolean(activeTypeFilter && activeTypeFilter !== ev.type);
                                  return (
                                    <button
                                      key={ev.id || `${mIdx}-${idx}`}
                                      type="button"
                                      className={`tl-heat-sq ${isDimmed ? 'is-dimmed' : ''}`}
                                      style={{ '--chip-color': tObj.cssVar }}
                                      aria-label={`${tObj.label} · ${formatFullDate(ev, selectedYear)}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExpandClient(client.name);
                                      }}
                                      onMouseEnter={(e) => handleChipEnter(e, tObj, [ev])}
                                      onMouseMove={handleChipMove}
                                      onMouseLeave={handleChipLeave}
                                      onFocus={(e) => handleChipFocus(e, tObj, [ev])}
                                      onBlur={handleChipLeave}
                                    />
                                  );
                                })
                              ) : (
                                groupedByType.map(grp => {
                                  const tObj = TYPE_MAP[grp.type] || TIMELINE_TYPES[4];
                                  const count = grp.items.length;
                                  const isDimmed = Boolean(activeTypeFilter && activeTypeFilter !== grp.type);
                                  return (
                                    <button
                                      key={grp.type}
                                      type="button"
                                      className={`tl-chip ${isDimmed ? 'is-dimmed' : ''}`}
                                      style={{
                                        '--chip-color': tObj.cssVar,
                                        '--chip-text': tObj.textColor
                                      }}
                                      aria-label={`${tObj.label}${count > 1 ? ` ×${count}` : ''}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExpandClient(client.name);
                                      }}
                                      onMouseEnter={(e) => handleChipEnter(e, tObj, grp.items)}
                                      onMouseMove={handleChipMove}
                                      onMouseLeave={handleChipLeave}
                                      onFocus={(e) => handleChipFocus(e, tObj, grp.items)}
                                      onBlur={handleChipLeave}
                                    >
                                      {tObj.short}{count > 1 ? ` ×${count}` : ''}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          );
                        })}

                        {/* Columna 14: Total Σ */}
                        <div className="tl-total-cell">
                          <span className="tl-total-num">{client.visibleTotal}</span>
                          <span className="tl-total-lbl">TRAT.</span>
                        </div>
                      </div>

                      {/* Panel expandible con detalle fino */}
                      <div
                        className={`tl-detail-collapse ${isExpanded ? 'open' : ''}`}
                        aria-hidden={!isExpanded}
                      >
                        <div className="tl-detail-inner">
                          <table className="tl-detail-table">
                            <thead>
                              <tr>
                                <th>Fecha</th>
                                <th>Tipo</th>
                                <th>Técnico</th>
                              </tr>
                            </thead>
                            <tbody>
                              {client.filteredEvents.map((ev, i) => {
                                const tObj = TYPE_MAP[ev.type] || TIMELINE_TYPES[4];
                                return (
                                  <tr key={ev.id || `${ev.fecha}-${ev.type}-${i}`}>
                                    <td className="tl-detail-date">
                                      {formatShortDate(ev)}
                                    </td>
                                    <td>
                                      <span
                                        className="tl-detail-type-chip"
                                        style={{
                                          '--chip-color': tObj.cssVar,
                                          '--chip-text': tObj.textColor
                                        }}
                                      >
                                        <span className="tl-detail-dot" style={{ backgroundColor: tObj.cssVar }} />
                                        <span>{tObj.label}</span>
                                      </span>
                                    </td>
                                    <td className="tl-detail-tech">
                                      {ev.tecnico || 'Propio'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer de Totales Globales */}
      <div className="tl-footer-card">
        <span className="tl-footer-main">
          Total {selectedYear}: <strong>{globalTotals.total}</strong>{' '}
          {globalTotals.total === 1 ? 'tratamiento' : 'tratamientos'}
        </span>
        {TIMELINE_TYPES.map(t => {
          const count = globalTotals.counts[t.id] || 0;
          if (count === 0) return null;
          return (
            <span key={t.id} className="tl-footer-item">
              <span className="tl-footer-dot" style={{ backgroundColor: t.cssVar }} />
              <strong>{count}</strong>
              <span>{t.label}</span>
            </span>
          );
        })}
      </div>

      {/* Tooltip flotante */}
      {tooltip && createPortal(
        <div
          className="tl-tooltip"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
          role="tooltip"
        >
          <div className="tl-tooltip-head">
            <span className="tl-tooltip-dot" style={{ backgroundColor: tooltip.typeObj.cssVar }} />
            <strong>{tooltip.typeObj.label}</strong>
          </div>
          <div className="tl-tooltip-dates">
            {tooltip.events.map((ev, idx) => (
              <div key={idx}>{formatFullDate(ev, selectedYear)}</div>
            ))}
          </div>
          <div className="tl-tooltip-tech">
            Técnico: {tooltip.events[0]?.tecnico || 'Propio'}
          </div>
        </div>,
        document.body
      )}
    </section>
  );
};

export default ClientTimelineSummary;
