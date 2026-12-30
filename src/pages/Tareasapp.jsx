import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  CheckCircle2, Circle, Edit3, Trash2, Plus, Search, 
  Settings, MessageSquare, MoreVertical, LayoutGrid, Calendar as CalendarIcon,
  MinusCircle, X, FileDown, FileText, Check, Navigation,
  ArrowDownAZ, ArrowUpZA, Layers, Bug, FlaskConical, Thermometer, Wind, Droplet, ClipboardList
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { mockTareas, months } from '../data/mockTareas';
import { supabase } from '../lib/supabase';
import { openMapsForClient } from '../utils/navigation';
import { isClienteActivo } from '../utils/clientUtils';
import './Tareasapp.css';

// Mini Calendar Component for filtering tasks by completed day
const MiniCalendar = ({ currentMonth, currentYear, completedTasksByDay, selectedDayFilter, onSelectDay }) => {
  const monthNamesList = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const monthIdx = monthNamesList.indexOf(currentMonth);
  const daysInMonth = new Date(currentYear, monthIdx + 1, 0).getDate();
  
  let firstDayIndex = new Date(currentYear, monthIdx, 1).getDay(); // 0 is Sun, 1 is Mon...
  firstDayIndex = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // 0=Mon, 6=Sun

  const blanks = Array.from({ length: firstDayIndex }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="mini-cal-widget">
      <div className="mini-cal-header">
        <span>{currentMonth.toLowerCase()} {currentYear}</span>
        {selectedDayFilter && (
          <button 
            type="button"
            className="mini-cal-clear" 
            onClick={(e) => { e.stopPropagation(); onSelectDay(null); }} 
            title="Limpiar filtro de día"
          >
            ✕ Limpiar
          </button>
        )}
      </div>
      <div className="mini-cal-weekdays">
        <span>l</span><span>m</span><span>x</span><span>j</span><span>v</span><span>s</span><span>d</span>
      </div>
      <div className="mini-cal-grid">
        {blanks.map(b => (
          <div key={`b-${b}`} className="mini-cal-cell blank" />
        ))}
        {days.map(d => {
          const count = completedTasksByDay[d] || 0;
          const isSelected = selectedDayFilter === d;
          return (
            <button
              key={d}
              type="button"
              className={`mini-cal-cell day ${count > 0 ? 'has-tasks' : ''} ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectDay(isSelected ? null : d)}
              title={count > 0 ? `${d} de ${currentMonth}: ${count} actuación(es)` : `${d} de ${currentMonth}`}
            >
              <span>{d}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// Removed static clientesGlobales, we fetch them from DB

// standard tasks are fetched dynamically

const getRealWeeksForMonth = (monthName, year = 2026) => {
  const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const monthIndex = monthNames.indexOf(monthName.toLowerCase());
  if (monthIndex === -1) return [];

  let currentDate = new Date(year, monthIndex, 1);
  const dayOfWeek = currentDate.getDay(); // 0 is Sunday, 1 is Monday
  const diffToMonday = currentDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
  currentDate = new Date(currentDate.setDate(diffToMonday));

  const weeks = [];
  let weekNum = 1;

  while (true) {
    const startOfWeek = new Date(currentDate);
    const endOfWeek = new Date(currentDate);
    endOfWeek.setDate(endOfWeek.getDate() + 6); // Sunday
    
    const startStr = `${startOfWeek.getDate().toString().padStart(2, '0')}/${(startOfWeek.getMonth() + 1).toString().padStart(2, '0')}`;
    const endStr = `${endOfWeek.getDate().toString().padStart(2, '0')}/${(endOfWeek.getMonth() + 1).toString().padStart(2, '0')}`;
    
    weeks.push({
      id: Date.now() + weekNum.toString() + Math.random().toString().slice(2, 6),
      name: `Semana ${weekNum} (Del ${startStr} al ${endStr})`,
      status: 'pending',
      date: null
    });

    currentDate.setDate(currentDate.getDate() + 7);
    weekNum++;

    // Stop if the next Monday is strictly in the next month or later
    if (currentDate.getMonth() !== monthIndex && currentDate.getFullYear() >= year) {
       break;
    }
  }
  
  return weeks;
};

const Tareasapp = () => {
  const [tareas, setTareas] = useState([]);
  const [clientesGlobales, setClientesGlobales] = useState([]);
  const [defaultTasksList, setDefaultTasksList] = useState([]);
  const mesesNombres = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const [currentMonth, setCurrentMonth] = useState(mesesNombres[new Date().getMonth()]);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [filter, setFilter] = useState('Todos'); // 'Todos' | 'Pendientes' | 'Completos'
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newClientData, setNewClientData] = useState({ id: '', name: '', frecuencia: 'mensual', month: 'Agosto' });
  const [planRange, setPlanRange] = useState('from_current'); // 'from_current' | 'all_year'
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [isClearMonthsModalOpen, setIsClearMonthsModalOpen] = useState(false);
  const [selectedMonthsToClear, setSelectedMonthsToClear] = useState([
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio'
  ]);
  const [isClearing, setIsClearing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [selectedDayFilter, setSelectedDayFilter] = useState(null);
  const [showMobileCal, setShowMobileCal] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportMode, setExportMode] = useState('mes'); // 'mes' | 'dia'
  const [exportDay, setExportDay] = useState(1);
  const [exportIncludePending, setExportIncludePending] = useState(false);
  const [activeView, setActiveView] = useState('clientes'); // 'clientes' | 'servicios' | 'dias'
  const [selectedServiceFilter, setSelectedServiceFilter] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [clientSortOrder, setClientSortOrder] = useState(() => {
    return localStorage.getItem('tareas_client_sort_order') || 'az';
  });
  const [currentScrollLetter, setCurrentScrollLetter] = useState('A');
  const [isScrollingLetters, setIsScrollingLetters] = useState(false);
  const clientsScrollRef = useRef(null);
  const letterScrollTimeoutRef = useRef(null);

  // Reset day & service filter when month or year changes
  React.useEffect(() => {
    setSelectedDayFilter(null);
    setSelectedServiceFilter(null);
  }, [currentMonth, currentYear]);

  // Close card dropdown menu on outside click
  React.useEffect(() => {
    if (!openMenuId) return;
    const handleClickOutside = () => setOpenMenuId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openMenuId]);

  const availableTaskOptions = useMemo(() => {
    const set = new Set(defaultTasksList);
    tareas.forEach(t => {
      (t.tasks || []).forEach(item => {
        if (item.name && !item.name.startsWith('Semana ')) {
          set.add(item.name);
        }
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [defaultTasksList, tareas]);

  React.useEffect(() => {
    fetchData();
  }, [currentYear]);

  const fetchData = async () => {
    setLoading(true);
    // Cargar clientes (ordenados alfabéticamente)
    const { data: clientesData } = await supabase.from('clientes').select('*').order('name', { ascending: true });
    if (clientesData) setClientesGlobales(clientesData);

    const { data: estandarData } = await supabase.from('tareas_estandar').select('name');
    if (estandarData) setDefaultTasksList(estandarData.map(t => t.name));

    // Cargar tareas programadas filtradas por año
    const { data: tareasData } = await supabase.from('tareas_programadas').select('*, clientes(name)').eq('año', currentYear);
    if (tareasData) {
      const mapped = tareasData.map(t => {
        let cName = t.clientes?.name || 'Cliente Borrado';
        let frec = t.frecuencia;
        if (frec && (frec.startsWith('puntual:') || frec.startsWith('mensual:') || frec.startsWith('semanal:'))) {
          const parts = frec.split(':');
          frec = parts[0];
          cName = parts.slice(1).join(':').trim();
        }
        return {
          id: t.id,
          clientId: t.cliente_id,
          clientName: cName,
          month: t.mes,
          año: t.año,
          frecuencia: frec,
          rawFrecuencia: t.frecuencia,
          tasks: t.tareas_json,
          notas: t.notas || ''
        };
      });
      setTareas(mapped);
    }
    setLoading(false);
  };

  const toggleModalTask = (taskName) => {
    setSelectedTasks(prev => 
      prev.includes(taskName) ? prev.filter(t => t !== taskName) : [...prev, taskName]
    );
  };

  // Update default month when currentMonth changes if modal is closed
  React.useEffect(() => {
    if (!isModalOpen) setNewClientData(prev => ({ ...prev, month: currentMonth }));
  }, [currentMonth, isModalOpen]);

  const handleSavePlanning = async () => {
    if (!newClientData.id) {
      window.__toast?.success('Selecciona un cliente válido');
      return;
    }
    
    // Función helper para generar tareas según frecuencia y mes
    const generateTasksForMonth = (frecuencia, monthName) => {
      if (frecuencia === 'semanal') {
        return getRealWeeksForMonth(monthName, 2026);
      } else {
        // Mensual o puntual usa las tareas seleccionadas en los checkboxes
        return selectedTasks.map((tName, i) => ({
          id: Date.now() + 't' + i + Math.random().toString().slice(2, 6),
          name: tName,
          status: 'pending',
          date: null
        }));
      }
    };

    let toInsert = [];
    const isCustom = newClientData.id === '_custom_';
    const cid = isCustom ? null : newClientData.id;

    if (newClientData.frecuencia === 'puntual') {
      toInsert.push({
        cliente_id: cid,
        mes: newClientData.month,
        año: currentYear,
        frecuencia: isCustom ? `puntual: ${newClientData.name}` : 'puntual',
        tareas_json: generateTasksForMonth('puntual', newClientData.month)
      });
    } else {
      let targetMonths = months;
      if (planRange === 'from_current') {
        const startMonth = newClientData.month || currentMonth;
        const curIdx = months.findIndex(m => m.id === startMonth);
        if (curIdx >= 0) {
          targetMonths = months.slice(curIdx);
        }
      }
      toInsert = targetMonths.map(m => ({
        cliente_id: cid,
        mes: m.id,
        año: currentYear,
        frecuencia: isCustom ? `${newClientData.frecuencia}: ${newClientData.name}` : newClientData.frecuencia,
        tareas_json: generateTasksForMonth(newClientData.frecuencia, m.id)
      }));
    }

    const { data: insertedData, error } = await supabase.from('tareas_programadas').insert(toInsert).select();
    if (!error) {
      // === ESCENARIO B: Auto-completar si ya existen tratamientos ===
      try {
        const taskToTreatmentMap = {
          'hipercloracion': 'Hipercloracion', 'hipercloración': 'Hipercloracion',
          'choque termico': 'Choque', 'choque térmico': 'Choque',
          'limpieza torres': 'LimpTorres', 'limp. torres': 'LimpTorres',
          'limpieza depositos': 'LimpDep', 'limp. depositos': 'LimpDep', 'limpieza depósitos': 'LimpDep'
        };
        const clientName = newClientData.name;
        const now = new Date();
        const mesesNombres = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

        // Buscar tratamientos del cliente en este mes
        let treatQuery = supabase.from('aquapp_tratamientos').select('*');
        if (cid) {
          treatQuery = treatQuery.eq('cliente_id', cid);
        } else if (clientName) {
          treatQuery = treatQuery.ilike('cliente_nombre', clientName);
        }
        const { data: treatments } = await treatQuery;

        if (treatments && treatments.length > 0 && insertedData) {
          // Filtrar tratamientos del mes actual
          const mesActualIdx = now.getMonth();
          const añoActual = now.getFullYear();
          const treatThisMonth = treatments.filter(tr => {
            if (!tr.fecha) return false;
            let d;
            if (tr.fecha.includes('/')) {
              const parts = tr.fecha.split('/');
              d = new Date(parts[2], parseInt(parts[1]) - 1, parts[0]);
            } else {
              d = new Date(tr.fecha);
            }
            return d.getMonth() === mesActualIdx && d.getFullYear() === añoActual;
          });

          if (treatThisMonth.length > 0) {
            const treatTypes = treatThisMonth.map(t => t.tipo_tratamiento);
            
            for (const inserted of insertedData) {
              const mesInserted = inserted.mes;
              if (mesInserted !== mesesNombres[mesActualIdx]) continue;
              
              const tasks = inserted.tareas_json || [];
              let updated = false;
              const newTasks = tasks.map(task => {
                const taskLower = task.name.toLowerCase();
                for (const [keyword, treatType] of Object.entries(taskToTreatmentMap)) {
                  if (taskLower.includes(keyword) && treatTypes.includes(treatType) && task.status === 'pending') {
                    updated = true;
                    const treatDate = treatThisMonth.find(t => t.tipo_tratamiento === treatType);
                    let dateStr = null;
                    if (treatDate && treatDate.fecha) {
                      dateStr = treatDate.fecha.includes('-') 
                        ? treatDate.fecha.split('-').reverse().join('/') 
                        : treatDate.fecha;
                    }
                    return { ...task, status: 'completed', date: dateStr, auto: true };
                  }
                }
                return task;
              });
              if (updated) {
                await supabase.from('tareas_programadas').update({ tareas_json: newTasks }).eq('id', inserted.id);
              }
            }
          }
        }
      } catch (autoErr) {
        console.error('Error en auto-completar retroactivo:', autoErr);
      }

      // === ESCENARIO B (MUESTRAS): Auto-completar si ya existen muestras ===
      try {
        const clientName = newClientData.name;
        const now = new Date();
        const mesesNombres = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        const mesActualIdx = now.getMonth();
        const añoActual = now.getFullYear();

        // Buscar muestras del cliente
        let muestraQuery = supabase.from('aquapp_muestras').select('*');
        if (cid) {
          muestraQuery = muestraQuery.eq('cliente_id', cid);
        } else if (clientName) {
          muestraQuery = muestraQuery.ilike('cliente_nombre', clientName);
        }
        const { data: muestras } = await muestraQuery;

        if (muestras && muestras.length > 0 && insertedData) {
          const muestrasThisMonth = muestras.filter(m => {
            if (!m.fecha) return false;
            let d;
            if (m.fecha.includes('/')) {
              const parts = m.fecha.split('/');
              d = new Date(parts[2], parseInt(parts[1]) - 1, parts[0]);
            } else {
              d = new Date(m.fecha);
            }
            return d.getMonth() === mesActualIdx && d.getFullYear() === añoActual;
          });

          if (muestrasThisMonth.length > 0) {
            const lastMuestra = muestrasThisMonth[muestrasThisMonth.length - 1];
            let dateStr = lastMuestra.fecha;
            if (dateStr && dateStr.includes('-')) {
              dateStr = dateStr.split('-').reverse().join('/');
            }

            for (const inserted of insertedData) {
              if (inserted.mes !== mesesNombres[mesActualIdx]) continue;
              const tasks = inserted.tareas_json || [];
              let updated = false;
              const newTasks = tasks.map(task => {
                if (task.status === 'pending' && task.name.toLowerCase().includes('muestra')) {
                  updated = true;
                  return { ...task, status: 'completed', date: dateStr, auto: true };
                }
                return task;
              });
              if (updated) {
                await supabase.from('tareas_programadas').update({ tareas_json: newTasks }).eq('id', inserted.id);
              }
            }
          }
        }
      } catch (autoErr) {
        console.error('Error en auto-completar retroactivo muestras:', autoErr);
      }
      // === FIN AUTO-COMPLETAR ===

      fetchData();
      setIsModalOpen(false);
      setNewClientData({ id: '', name: '', frecuencia: 'mensual', month: currentMonth });
      setSelectedTasks([]);
    } else {
      window.__toast?.error("Error guardando en Supabase: " + error.message);
    }
  };

  const updateTaskInSupabase = async (tareaId, newTasksArray) => {
    await supabase.from('tareas_programadas').update({ tareas_json: newTasksArray }).eq('id', tareaId);
    // fetchData() removed to prevent UI flicker and delay. State is already updated optimistically.
  };

  const toggleTask = (tareaId, taskId) => {
    const tarea = tareas.find(t => t.id === tareaId);
    if (!tarea) return;

    const today = new Date();
    const todayStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

    const newTasks = tarea.tasks.map(t => {
      if (t.id === taskId) {
        if (t.status === 'pending') return { ...t, status: 'completed', date: todayStr };
        if (t.status === 'completed') return { ...t, status: 'skipped', date: null };
        return { ...t, status: 'pending', date: null };
      }
      return t;
    });
    setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, tasks: newTasks } : t));
    updateTaskInSupabase(tareaId, newTasks);
  };

  const addTask = (tareaId, taskName) => {
    const tarea = tareas.find(t => t.id === tareaId);
    if (!tarea) return;
    const newTasks = [...tarea.tasks, { id: Date.now().toString(), name: taskName, status: 'pending', date: null }];
    setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, tasks: newTasks } : t));
    updateTaskInSupabase(tareaId, newTasks);
  };

  const deleteTask = (tareaId, taskId) => {
    if (window.confirm('¿Seguro que quieres eliminar esta tarea?')) {
      const tarea = tareas.find(t => t.id === tareaId);
      if (!tarea) return;
      const newTasks = tarea.tasks.filter(t => t.id !== taskId);
      setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, tasks: newTasks } : t));
      updateTaskInSupabase(tareaId, newTasks);
    }
  };

  const deleteCard = async (tareaId) => {
    if (window.confirm('¿Seguro que quieres eliminar toda la ficha de este cliente para este mes?')) {
      const { error } = await supabase.from('tareas_programadas').delete().eq('id', tareaId);
      if (!error) fetchData();
    }
  };

  const handleMoveOrDuplicate = async (tareaId, action) => {
    const tarea = tareas.find(t => t.id === tareaId);
    if (!tarea) return;
    
    const currIdx = mesesNombres.findIndex(m => m.toLowerCase() === (tarea.month || '').toLowerCase());
    const suggestedMonth = currIdx >= 0 && currIdx < 11 ? mesesNombres[currIdx + 1] : mesesNombres[11];
    const targetMonth = window.prompt(
      `¿A qué mes quieres ${action === 'move' ? 'MOVER' : 'DUPLICAR'} esta ficha?\nEscribe el nombre del mes (ej: ${suggestedMonth}):`,
      suggestedMonth
    );
    if (!targetMonth) return;
    
    const validMonth = mesesNombres.find(m => m.toLowerCase() === targetMonth.toLowerCase().trim());
    if (!validMonth) {
      window.__toast?.error('Mes no válido. Asegúrate de escribirlo correctamente.');
      return;
    }

    if (action === 'move') {
      const { error } = await supabase.from('tareas_programadas').update({ mes: validMonth }).eq('id', tarea.id);
      if (!error) {
        window.__toast?.success(`Ficha movida a ${validMonth}`);
        fetchData();
      } else {
        window.__toast?.error('Error al mover la ficha');
      }
    } else {
      const baseFrec = tarea.frecuencia || 'puntual';
      const dbFrecuencia = !tarea.clientId
        ? (tarea.rawFrecuencia && tarea.rawFrecuencia.includes(':')
            ? tarea.rawFrecuencia
            : (tarea.clientName && tarea.clientName !== 'Cliente Borrado'
                ? `${baseFrec}: ${tarea.clientName}`
                : baseFrec))
        : (tarea.rawFrecuencia || baseFrec);

      const newTask = {
         cliente_id: tarea.clientId,
         mes: validMonth,
         año: tarea.año,
         frecuencia: dbFrecuencia,
         tareas_json: (tarea.tasks || []).map(t => ({
           ...t,
           status: 'pending',
           date: null,
           auto: false,
           id: Date.now() + Math.random().toString(36)
         })),
         notas: tarea.notas
      };
      const { error } = await supabase.from('tareas_programadas').insert([newTask]);
      if (!error) {
         window.__toast?.success(`Ficha duplicada en ${validMonth}.`);
         fetchData();
      } else {
         window.__toast?.error('Error al duplicar la ficha');
      }
    }
  };

  const handleConfirmClearMonths = async () => {
    if (selectedMonthsToClear.length === 0) {
      window.__toast?.error('Selecciona al menos un mes para vaciar.');
      return;
    }

    const countCards = tareas.filter(t => selectedMonthsToClear.includes(t.month)).length;
    const countTasks = tareas
      .filter(t => selectedMonthsToClear.includes(t.month))
      .reduce((sum, t) => sum + (t.tasks || []).length, 0);

    const confirmed = window.confirm(
      `¿Confirmas la eliminación permanente de todas las tareas de ${selectedMonthsToClear.length} meses seleccionados (${countCards} clientes y ${countTasks} tareas en total para el año ${currentYear})?\n\nEsta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setIsClearing(true);
    try {
      const { error } = await supabase
        .from('tareas_programadas')
        .delete()
        .eq('año', currentYear)
        .in('mes', selectedMonthsToClear);

      if (!error) {
        window.__toast?.success(`¡Limpieza completada! Se han eliminado ${countCards} fichas de clientes.`);
        setIsClearMonthsModalOpen(false);
        await fetchData();
      } else {
        console.error('Error al vaciar meses:', error);
        window.__toast?.error('Error al eliminar: ' + (error.message || 'Error de conexión'));
      }
    } catch (err) {
      console.error(err);
      window.__toast?.error('Error de conexión al eliminar las tareas.');
    } finally {
      setIsClearing(false);
    }
  };

  const changeTaskDate = (tareaId, taskId, rawDate) => {
    if (!rawDate) return;
    const parts = rawDate.split('-');
    const newDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
    const tarea = tareas.find(t => t.id === tareaId);
    if (!tarea) return;
    const newTasks = tarea.tasks.map(t => t.id === taskId ? { ...t, date: newDate } : t);
    setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, tasks: newTasks } : t));
    updateTaskInSupabase(tareaId, newTasks);
  };

  const addNote = async (tareaId) => {
    const tarea = tareas.find(t => t.id === tareaId);
    const newNote = window.prompt('Añade una nota para este cliente:', tarea.notas || '');
    if (newNote !== null) {
      setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, notas: newNote } : t));
      await supabase.from('tareas_programadas').update({ notas: newNote }).eq('id', tareaId);
    }
  };

  const parseTaskDate = (dateStr) => {
    if (!dateStr) return null;
    let str = String(dateStr).trim();
    if (str.includes('T')) str = str.split('T')[0];
    str = str.replace(/-/g, '/');
    const parts = str.split('/');
    
    let d, m, y;
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        y = parseInt(parts[0], 10);
        m = parseInt(parts[1], 10) - 1;
        d = parseInt(parts[2], 10);
      } else {
        d = parseInt(parts[0], 10);
        m = parseInt(parts[1], 10) - 1;
        y = parseInt(parts[2], 10);
      }
    } else {
      return null;
    }

    if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
    const dateObj = new Date(y, m, d);
    if (isNaN(dateObj.getTime())) return null;

    return {
      d,
      m,
      y,
      dateObj,
      formatted: `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}/${y}`
    };
  };

  const getDayOfWeekName = (dateObj) => {
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return days[dateObj.getDay()];
  };

  const handleExportPDF = () => {
    // 1. Gather all tasks in currentMonth
    const monthTasks = tareas.filter(t => t.month === currentMonth && (!t.año || Number(t.año) === currentYear));

    // 2. Build grouped data by day
    const dayGroups = new Map();
    const undatedTasks = [];
    const pendingClients = [];

    monthTasks.forEach(item => {
      const cName = item.clientName || 'Cliente';
      const notas = item.notas || '';

      const completedTasks = (item.tasks || []).filter(t => t.status === 'completed');
      const pendingTasks = (item.tasks || []).filter(t => t.status === 'pending');

      if (exportIncludePending && pendingTasks.length > 0) {
        pendingClients.push({
          clientName: cName,
          tasks: pendingTasks.map(t => t.name),
          notas: notas
        });
      }

      completedTasks.forEach(task => {
        const parsed = parseTaskDate(task.date);
        if (parsed) {
          if (exportMode === 'dia' && exportDay !== null && parsed.d !== Number(exportDay)) {
            return;
          }

          const sortKey = `${parsed.y}-${String(parsed.m + 1).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
          if (!dayGroups.has(sortKey)) {
            const dayName = getDayOfWeekName(parsed.dateObj);
            dayGroups.set(sortKey, {
              sortKey,
              dayNum: parsed.d,
              dateStr: parsed.formatted,
              dayName: dayName,
              clients: new Map()
            });
          }

          const dayEntry = dayGroups.get(sortKey);
          if (!dayEntry.clients.has(cName)) {
            dayEntry.clients.set(cName, {
              clientName: cName,
              tasks: [],
              notas: notas
            });
          }
          dayEntry.clients.get(cName).tasks.push(task.name);
        } else {
          if (exportMode === 'mes') {
            undatedTasks.push({
              clientName: cName,
              taskName: task.name,
              notas: notas
            });
          }
        }
      });
    });

    if (dayGroups.size === 0 && undatedTasks.length === 0 && (!exportIncludePending || pendingClients.length === 0)) {
      window.__toast?.warning(
        exportMode === 'dia' 
          ? `No hay tareas completadas registradas en el día ${exportDay} de ${currentMonth}.`
          : `No hay tareas completadas registradas con fecha en ${currentMonth} ${currentYear}.`
      );
      return;
    }

    // 3. Build jsPDF document
    const doc = new jsPDF('portrait');
    const pageWidth = doc.internal.pageSize.getWidth();

    // Top Header Banner
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 28, 'F');

    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text('AGENDAPP · REGISTRO DE TAREAS Y ACTUACIONES', 14, 13);

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(224, 231, 255);
    const subTitleText = exportMode === 'dia' && exportDay !== null
      ? `Informe Diario de Actuaciones — Día ${exportDay} de ${currentMonth} ${currentYear}`
      : `Informe Mensual de Actuaciones — ${currentMonth} ${currentYear}`;
    doc.text(subTitleText, 14, 21);

    // Summary Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 33, pageWidth - 28, 20, 2, 2, 'FD');

    const totalDaysWithWork = dayGroups.size;
    let totalTasksDone = 0;
    const uniqueClientsSet = new Set();
    dayGroups.forEach(d => {
      d.clients.forEach(c => {
        uniqueClientsSet.add(c.clientName);
        totalTasksDone += c.tasks.length;
      });
    });

    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');

    const now = new Date();
    const dateEmitted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    doc.text(`Período: ${currentMonth} ${currentYear}`, 18, 41);
    doc.text(`Días con actividad: ${totalDaysWithWork}`, 75, 41);
    doc.text(`Clientes atendidos: ${uniqueClientsSet.size}`, 130, 41);

    doc.setFont('helvetica', 'normal');
    doc.text(`Actuaciones realizadas: ${totalTasksDone}`, 18, 48);
    doc.text(`Fecha de emisión: ${dateEmitted}`, 75, 48);

    // 4. Build Table Rows with Day Section Banners
    const sortedDayKeys = Array.from(dayGroups.keys()).sort();
    const tableData = [];

    sortedDayKeys.forEach(sortKey => {
      const dayEntry = dayGroups.get(sortKey);
      const clientEntries = Array.from(dayEntry.clients.values()).sort((a, b) => a.clientName.localeCompare(b.clientName));
      const totalActuacionesDia = clientEntries.reduce((acc, c) => acc + c.tasks.length, 0);

      // Section Banner Row for the Day (No emojis to ensure clean PDF font rendering)
      tableData.push([
        {
          content: `DÍA ${dayEntry.dayNum} · ${dayEntry.dayName.toUpperCase()}, ${dayEntry.dateStr}  (${clientEntries.length} ${clientEntries.length === 1 ? 'cliente' : 'clientes'} · ${totalActuacionesDia} ${totalActuacionesDia === 1 ? 'actuación' : 'actuaciones'})`,
          colSpan: 4,
          styles: {
            fillColor: [238, 242, 255],
            textColor: [67, 56, 202],
            fontStyle: 'bold',
            fontSize: 9,
            cellPadding: { top: 3.5, bottom: 3.5, left: 6, right: 6 },
            halign: 'left'
          }
        }
      ]);

      clientEntries.forEach((c) => {
        const taskListFormatted = c.tasks.map(t => `- ${t}`).join('\n');
        tableData.push([
          dayEntry.dateStr,
          c.clientName,
          taskListFormatted,
          c.notas || '-'
        ]);
      });
    });

    if (undatedTasks.length > 0) {
      const undatedByClient = new Map();
      undatedTasks.forEach(u => {
        if (!undatedByClient.has(u.clientName)) undatedByClient.set(u.clientName, { tasks: [], notas: u.notas });
        undatedByClient.get(u.clientName).tasks.push(u.taskName);
      });

      tableData.push([
        {
          content: `OTRAS ACTUACIONES DEL MES (SIN FECHA REGISTRADA)`,
          colSpan: 4,
          styles: {
            fillColor: [241, 245, 249],
            textColor: [71, 85, 105],
            fontStyle: 'bold',
            fontSize: 8.5,
            cellPadding: { top: 3, bottom: 3, left: 6, right: 6 },
            halign: 'left'
          }
        }
      ]);

      undatedByClient.forEach((val, cName) => {
        tableData.push([
          'Sin fecha',
          cName,
          val.tasks.map(t => `- ${t}`).join('\n'),
          val.notas || '-'
        ]);
      });
    }

    autoTable(doc, {
      startY: 58,
      margin: { left: 14, right: 14 },
      tableWidth: 182,
      head: [['Fecha / Día', 'Cliente', 'Actuaciones Realizadas', 'Observaciones']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [79, 70, 229],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.5,
        halign: 'left'
      },
      styles: {
        fontSize: 8.8,
        cellPadding: 3.5,
        valign: 'top',
        lineColor: [226, 232, 240],
        lineWidth: 0.5
      },
      columnStyles: {
        0: { cellWidth: 26, fontStyle: 'bold', halign: 'center', textColor: [30, 41, 59] },
        1: { cellWidth: 50, fontStyle: 'bold', textColor: [15, 23, 42] },
        2: { cellWidth: 70, textColor: [30, 41, 59] },
        3: { cellWidth: 36, textColor: [100, 116, 139], fontStyle: 'italic' }
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      didDrawPage: () => {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount} · Agendapp`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );
      }
    });

    // 5. Optional Pending Annex
    if (exportIncludePending && pendingClients.length > 0) {
      const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 12 : 60;
      
      if (finalY > doc.internal.pageSize.getHeight() - 60) {
        doc.addPage();
      }

      const currentY = finalY > doc.internal.pageSize.getHeight() - 60 ? 20 : finalY;

      doc.setFontSize(11);
      doc.setTextColor(185, 28, 28);
      doc.setFont('helvetica', 'bold');
      doc.text('Anexo: Actuaciones Pendientes del Mes', 14, currentY);

      const pendingTableData = pendingClients.map(c => [
        c.clientName,
        c.tasks.map(t => `- ${t}`).join('\n'),
        c.notas || '-'
      ]);

      autoTable(doc, {
        startY: currentY + 4,
        margin: { left: 14, right: 14 },
        tableWidth: 182,
        head: [['Cliente', 'Tareas Pendientes', 'Observaciones']],
        body: pendingTableData,
        theme: 'grid',
        headStyles: {
          fillColor: [239, 68, 68],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9
        },
        styles: {
          fontSize: 8.5,
          cellPadding: 3,
          valign: 'top'
        },
        columnStyles: {
          0: { cellWidth: 55, fontStyle: 'bold' },
          1: { cellWidth: 85 },
          2: { cellWidth: 42, textColor: [100, 116, 139] }
        }
      });
    }

    const filename = exportMode === 'dia' && exportDay !== null
      ? `Tareas_Dia_${exportDay}_${currentMonth}_${currentYear}.pdf`
      : `Tareas_${currentMonth}_${currentYear}.pdf`;

    doc.save(filename);
    setIsExportModalOpen(false);
    window.__toast?.success(`PDF descargado: ${filename}`);
  };

  const getProgressInfo = (tarea) => {
    const total = tarea.tasks.length;
    const completedOrSkipped = tarea.tasks.filter(t => t.status === 'completed' || t.status === 'skipped').length;
    const completed = tarea.tasks.filter(t => t.status === 'completed').length;
    const percentage = total === 0 ? 0 : Math.round((completedOrSkipped / total) * 100);
    return { total, completed, completedOrSkipped, percentage };
  };

  const tareasDelMes = tareas.filter(t => t.month === currentMonth);
  const monthIdx = mesesNombres.indexOf(currentMonth);

  // Map of completed tasks per day of the selected month
  const completedTasksByDay = useMemo(() => {
    const map = {};
    tareasDelMes.forEach(t => {
      (t.tasks || []).forEach(task => {
        if (task.status === 'completed' && task.date) {
          const cleanDate = task.date.replace(/-/g, '/');
          const parts = cleanDate.split('/');
          if (parts.length === 3) {
            const dayNum = parseInt(parts[0], 10);
            const mNum = parseInt(parts[1], 10) - 1;
            const yNum = parseInt(parts[2], 10);
            if (mNum === monthIdx && (!yNum || yNum === currentYear)) {
              map[dayNum] = (map[dayNum] || 0) + 1;
            }
          }
        }
      });
    });
    return map;
  }, [tareasDelMes, monthIdx, currentYear]);

  // Chronological grouped data for "Vista por Días"
  const daysChronological = useMemo(() => {
    const map = new Map();
    tareasDelMes.forEach(t => {
      (t.tasks || []).forEach(task => {
        if (task.status === 'completed' && task.date) {
          const parsed = parseTaskDate(task.date);
          if (parsed && parsed.m === monthIdx && (!parsed.y || parsed.y === currentYear)) {
            const dayNum = parsed.d;
            if (!map.has(dayNum)) {
              map.set(dayNum, {
                dayNum,
                dateFormatted: parsed.formatted,
                dayOfWeek: getDayOfWeekName(parsed.dateObj),
                clients: new Map()
              });
            }
            const dayEntry = map.get(dayNum);
            if (!dayEntry.clients.has(t.clientName)) {
              dayEntry.clients.set(t.clientName, {
                tareaId: t.id,
                clientName: t.clientName,
                frecuencia: t.frecuencia,
                notas: t.notas,
                tasks: []
              });
            }
            dayEntry.clients.get(t.clientName).tasks.push(task);
          }
        }
      });
    });

    return Array.from(map.values())
      .sort((a, b) => a.dayNum - b.dayNum)
      .map(d => ({
        ...d,
        clientsList: Array.from(d.clients.values())
      }));
  }, [tareasDelMes, monthIdx, currentYear]);

  const filteredDaysChronological = useMemo(() => {
    if (!searchQuery) return daysChronological;
    const q = searchQuery.toLowerCase();
    return daysChronological.filter(d => 
      d.clientsList.some(c => 
        c.clientName.toLowerCase().includes(q) || 
        c.tasks.some(t => t.name.toLowerCase().includes(q))
      )
    );
  }, [daysChronological, searchQuery]);

  // Stats calculations based ONLY on current month
  const totalActuaciones = tareasDelMes.reduce((acc, t) => acc + t.tasks.length, 0);
  const actuacionesCompletadas = tareasDelMes.reduce((acc, t) => acc + getProgressInfo(t).completedOrSkipped, 0);
  const totalClientes = tareasDelMes.length;
  
  const completadosCount = actuacionesCompletadas;
  const pendientesCount = totalActuaciones - actuacionesCompletadas;
  const globalProgress = totalActuaciones === 0 ? 0 : Math.round((actuacionesCompletadas / totalActuaciones) * 100);

  // Apply visual filter, day filter, search, and alphabetical client sorting
  const currentTareas = useMemo(() => {
    return tareasDelMes
      .filter(t => {
        // 1. Search filter
        if (searchQuery && !t.clientName.toLowerCase().includes(searchQuery.toLowerCase()) && !t.tasks.some(task => task.name.toLowerCase().includes(searchQuery.toLowerCase()))) {
          return false;
        }

        // 2. Day filter (if a specific day is clicked in mini calendar)
        if (selectedDayFilter) {
          const hasTaskOnDay = t.tasks.some(task => {
            if (task.status !== 'completed' || !task.date) return false;
            const cleanDate = task.date.replace(/-/g, '/');
            const parts = cleanDate.split('/');
            if (parts.length === 3) {
              const d = parseInt(parts[0], 10);
              const m = parseInt(parts[1], 10) - 1;
              const y = parseInt(parts[2], 10);
              return d === selectedDayFilter && m === monthIdx && (!y || y === currentYear);
            }
            return false;
          });
          if (!hasTaskOnDay) return false;
        }
        
        // 3. Status filter
        if (filter === 'Todos') return true;
        const isCompleted = getProgressInfo(t).percentage === 100;
        if (filter === 'Completos') return isCompleted;
        if (filter === 'Pendientes') return !isCompleted;
        return true;
      })
      .sort((a, b) => {
        const nameA = a.clientName || '';
        const nameB = b.clientName || '';
        if (clientSortOrder === 'za') {
          return nameB.localeCompare(nameA, 'es', { sensitivity: 'base', numeric: true });
        }
        return nameA.localeCompare(nameB, 'es', { sensitivity: 'base', numeric: true });
      });
  }, [tareasDelMes, searchQuery, selectedDayFilter, monthIdx, currentYear, filter, clientSortOrder]);

  const groupedTareasByLetter = useMemo(() => {
    const groups = {};
    currentTareas.forEach(tarea => {
      const raw = (tarea.clientName || '').trim();
      const cleanChar = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0]?.toUpperCase() || '#';
      const letter = /[A-Z]/.test(cleanChar) ? cleanChar : '#';
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(tarea);
    });
    return Object.keys(groups)
      .sort((a, b) => {
        if (a === '#') return 1;
        if (b === '#') return -1;
        return clientSortOrder === 'za' ? b.localeCompare(a) : a.localeCompare(b);
      })
      .map(letter => ({ letter, items: groups[letter] }));
  }, [currentTareas, clientSortOrder]);

  const availableClientLetters = useMemo(() => {
    return groupedTareasByLetter.map(g => g.letter);
  }, [groupedTareasByLetter]);

  useEffect(() => {
    if (availableClientLetters.length > 0 && !availableClientLetters.includes(currentScrollLetter)) {
      setCurrentScrollLetter(availableClientLetters[0]);
    }
  }, [availableClientLetters, currentScrollLetter]);

  const scrollToClientLetter = (letter) => {
    const el = document.getElementById(`tf-letter-sec-${letter}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentScrollLetter(letter);
      setIsScrollingLetters(true);
      if (letterScrollTimeoutRef.current) clearTimeout(letterScrollTimeoutRef.current);
      letterScrollTimeoutRef.current = setTimeout(() => {
        setIsScrollingLetters(false);
      }, 1000);
    }
  };

  useEffect(() => {
    if (activeView !== 'clientes') return;

    const updateActiveLetter = (e) => {
      const sections = document.querySelectorAll('.tf-letter-section');
      if (sections.length === 0) return;

      const scrollContainer = clientsScrollRef.current;
      let triggerY = 180;
      if (scrollContainer && e?.target === scrollContainer) {
        triggerY = scrollContainer.getBoundingClientRect().top + 56;
      } else if (scrollContainer && window.innerWidth > 768) {
        triggerY = scrollContainer.getBoundingClientRect().top + 56;
      }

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

      setIsScrollingLetters(true);
      if (letterScrollTimeoutRef.current) {
        clearTimeout(letterScrollTimeoutRef.current);
      }
      letterScrollTimeoutRef.current = setTimeout(() => {
        setIsScrollingLetters(false);
      }, 850);
    };

    const scrollContainer = clientsScrollRef.current;
    const mainContainer = document.querySelector('.main-content');
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', updateActiveLetter, { passive: true });
    }
    window.addEventListener('scroll', updateActiveLetter, { passive: true });
    if (mainContainer) {
      mainContainer.addEventListener('scroll', updateActiveLetter, { passive: true });
    }

    return () => {
      if (scrollContainer) {
        scrollContainer.removeEventListener('scroll', updateActiveLetter);
      }
      window.removeEventListener('scroll', updateActiveLetter);
      if (mainContainer) {
        mainContainer.removeEventListener('scroll', updateActiveLetter);
      }
      if (letterScrollTimeoutRef.current) {
        clearTimeout(letterScrollTimeoutRef.current);
      }
    };
  }, [activeView, groupedTareasByLetter]);

  const getServiceTheme = (serviceName) => {
    if (serviceName === 'Visitas Semanales') {
      return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.35)', icon: CalendarIcon };
    }
    const s = (serviceName || '').toLowerCase();
    if (s.includes('plaga')) {
      return { color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.35)', icon: Bug };
    }
    if (s.includes('muestra')) {
      return { color: '#6366f1', bg: 'rgba(99, 102, 241, 0.12)', border: 'rgba(99, 102, 241, 0.35)', icon: FlaskConical };
    }
    if (s.includes('medici') || s.includes('temp') || s.includes('cloro')) {
      return { color: '#0ea5e9', bg: 'rgba(14, 165, 233, 0.12)', border: 'rgba(14, 165, 233, 0.35)', icon: Thermometer };
    }
    if (s.includes('torre')) {
      return { color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)', border: 'rgba(2, 132, 199, 0.35)', icon: Wind };
    }
    if (s.includes('hiper') || s.includes('choque') || s.includes('trat') || s.includes('dep') || s.includes('limp')) {
      return { color: '#a855f7', bg: 'rgba(168, 85, 247, 0.12)', border: 'rgba(168, 85, 247, 0.35)', icon: Droplet };
    }
    return { color: '#64748b', bg: 'rgba(100, 116, 139, 0.12)', border: 'rgba(100, 116, 139, 0.3)', icon: ClipboardList };
  };

  const servicesGrouped = useMemo(() => {
    const groupsMap = new Map();
    const q = searchQuery.trim().toLowerCase();

    tareasDelMes.forEach(t => {
      (t.tasks || []).forEach(task => {
        const isWeekly = (task.name || '').startsWith('Semana ') || t.frecuencia === 'semanal';
        const rawServiceName = isWeekly ? 'Visitas Semanales' : ((task.name || 'Otros').trim() || 'Otros');
        const normKey = rawServiceName.toLowerCase();

        if (!groupsMap.has(normKey)) {
          groupsMap.set(normKey, {
            key: normKey,
            serviceName: rawServiceName,
            isWeekly,
            total: 0,
            completed: 0,
            pending: 0,
            visibleItems: []
          });
        }

        const group = groupsMap.get(normKey);
        group.total++;
        const isDone = task.status === 'completed' || task.status === 'skipped';
        if (isDone) group.completed++;
        else group.pending++;

        // Aplicar filtros visuales activos
        if (selectedDayFilter) {
          if (task.status !== 'completed' || !task.date) return;
          const cleanDate = task.date.replace(/-/g, '/');
          const parts = cleanDate.split('/');
          if (parts.length !== 3) return;
          const d = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const y = parseInt(parts[2], 10);
          if (d !== selectedDayFilter || m !== monthIdx || (y && y !== currentYear)) return;
        }

        if (filter === 'Pendientes' && isDone) return;
        if (filter === 'Completos' && !isDone) return;

        if (q) {
          const match =
            (t.clientName || '').toLowerCase().includes(q) ||
            rawServiceName.toLowerCase().includes(q) ||
            (task.name || '').toLowerCase().includes(q);
          if (!match) return;
        }

        group.visibleItems.push({
          tareaId: t.id,
          clientName: t.clientName,
          notas: t.notas,
          task,
          subLabel: isWeekly ? task.name : null
        });
      });
    });

    const result = Array.from(groupsMap.values()).map(g => {
      g.visibleItems.sort((a, b) => {
        const nameA = a.clientName || '';
        const nameB = b.clientName || '';
        const cmp = clientSortOrder === 'za'
          ? nameB.localeCompare(nameA, 'es', { sensitivity: 'base', numeric: true })
          : nameA.localeCompare(nameB, 'es', { sensitivity: 'base', numeric: true });
        if (cmp !== 0) return cmp;
        return (a.subLabel || '').localeCompare(b.subLabel || '', 'es', { numeric: true });
      });
      g.percentage = g.total === 0 ? 0 : Math.round((g.completed / g.total) * 100);
      return g;
    });

    // 'Visitas Semanales' al final; resto por mayor total descendente y luego alfabético
    result.sort((a, b) => {
      if (a.isWeekly && !b.isWeekly) return 1;
      if (!a.isWeekly && b.isWeekly) return -1;
      if (b.total !== a.total) return b.total - a.total;
      return a.serviceName.localeCompare(b.serviceName, 'es', { sensitivity: 'base' });
    });

    return result;
  }, [tareasDelMes, searchQuery, selectedDayFilter, monthIdx, currentYear, filter, clientSortOrder]);

  return (
    <div className="taskflow-container animate-fade-in">
      {/* Secondary Sidebar for Months & Mini Calendar */}
      <aside className="taskflow-sidebar">
        <p className="sidebar-subtitle">PLANIFICACIÓN MENSUAL</p>
        
        <div className="year-selector" style={{position: 'relative', padding: 0}}>
          <select 
            value={currentYear}
            onChange={(e) => setCurrentYear(Number(e.target.value))}
            style={{width: '100%', appearance: 'none', background: 'transparent', border: 'none', padding: '12px', fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)', outline: 'none', cursor: 'pointer'}}
          >
            <option value={2025}>2025</option>
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
          </select>
          <div style={{position: 'absolute', right: '12px', top: '14px', pointerEvents: 'none', color: 'var(--text-muted)'}}>
            <ChevronDownIcon />
          </div>
        </div>

        <div className="months-list">
          <p className="section-label">MESES</p>
          {months.map(m => {
            const tareasDelMesIter = tareas.filter(t => t.month === m.id);
            const totalActuacionesMes = tareasDelMesIter.reduce((acc, t) => acc + t.tasks.length, 0);
            const actuacionesCompletadasMes = tareasDelMesIter.reduce((acc, t) => acc + getProgressInfo(t).completedOrSkipped, 0);
            const progressStr = totalActuacionesMes === 0 ? '0%' : Math.round((actuacionesCompletadasMes / totalActuacionesMes) * 100) + '%';
            
            return (
              <div 
                key={m.id} 
                className={`month-item ${currentMonth === m.id ? 'active' : ''}`}
                onClick={() => setCurrentMonth(m.id)}
              >
                <span>{m.label}</span>
                <span className="month-badge">{progressStr}</span>
              </div>
            );
          })}
        </div>

        {/* Desktop Mini Calendar Widget */}
        <div className="desktop-mini-cal-wrapper">
          <p className="section-label" style={{ marginTop: '16px' }}>CALENDARIO DEL MES</p>
          <MiniCalendar 
            currentMonth={currentMonth} 
            currentYear={currentYear} 
            completedTasksByDay={completedTasksByDay} 
            selectedDayFilter={selectedDayFilter} 
            onSelectDay={setSelectedDayFilter} 
          />
        </div>

        <button 
          className="btn-nueva-planificacion" 
          onClick={() => setIsModalOpen(true)}
          style={{background: 'var(--accent-workapp)', color: 'var(--text-on-primary)', border: 'none', padding: '12px 16px', borderRadius: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', boxShadow: 'var(--shadow-md)', marginTop: '16px', width: 'calc(100% - 40px)', margin: '16px 20px 0 20px'}}
        >
          <Plus size={20} /> Añadir Planificación
        </button>

        <button 
          type="button"
          onClick={() => setIsClearMonthsModalOpen(true)}
          style={{
            background: 'rgba(239, 68, 68, 0.08)',
            color: 'var(--color-danger, #ef4444)',
            border: '1px dashed var(--color-danger, #ef4444)',
            padding: '10px 16px',
            borderRadius: '12px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            cursor: 'pointer',
            width: 'calc(100% - 40px)',
            margin: '10px 20px 0 20px',
            fontSize: '0.85rem'
          }}
          title="Vaciar o limpiar tareas de meses anteriores"
        >
          <Trash2 size={16} /> Vaciar / Limpiar Meses
        </button>

      </aside>

      {/* Main Content Area */}
      <main className="taskflow-main">
        {/* Top Header */}
        <header className="taskflow-header">
          <div className="header-left">
            <h1>{currentMonth} {currentYear}</h1>
            <p className="subtitle-stats">
              Actualmente tienes <strong>{totalActuaciones} actuaciones</strong> pendientes desglosadas entre <strong>{totalClientes} clientes</strong>
            </p>
          </div>
          
          <div className="header-right" style={{display: 'flex', gap: '20px', alignItems: 'center'}}>
            <div className="global-progress">
              <div className="progress-texts">
                <span className="prog-label">Progreso Mensual</span>
                <span className="prog-value-green">{globalProgress}%</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{width: `${globalProgress}%`}}></div>
              </div>
              <p className="prog-subtext">{completadosCount} de {totalActuaciones} actuaciones completadas</p>
            </div>
            <div className="big-percentage">{globalProgress}%</div>
          </div>
        </header>

        {/* Filters and Search */}
        <div className="taskflow-filters">
          <div className="view-toggles">
            <button 
              type="button"
              className={`toggle-btn ${activeView === 'clientes' ? 'active' : ''}`}
              onClick={() => setActiveView('clientes')}
              title="Vista de fichas por cliente"
            >
              <LayoutGrid size={14} /> Clientes
            </button>
            <button
              type="button"
              className={`toggle-btn ${activeView === 'servicios' ? 'active' : ''}`}
              onClick={() => setActiveView('servicios')}
              title="Vista agrupada por tipo de servicio"
            >
              <Layers size={14} /> Por Servicios {servicesGrouped.length > 0 && <span className="tf-toggle-count">{servicesGrouped.length}</span>}
            </button>
            <button 
              type="button"
              className={`toggle-btn ${activeView === 'dias' ? 'active' : ''}`}
              onClick={() => setActiveView('dias')}
              title="Vista cronológica por días"
            >
              <CalendarIcon size={14} /> Por Días {daysChronological.length > 0 && <span style={{ background: activeView === 'dias' ? '#4f46e5' : '#e0e7ff', color: activeView === 'dias' ? '#fff' : '#4338ca', padding: '1px 6px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: '800', marginLeft: '4px' }}>{daysChronological.length}</span>}
            </button>
          </div>

          <div className="search-bar">
            <Search size={18} color="#94a3b8" />
            <input 
              type="text" 
              placeholder={
                activeView === 'clientes'
                  ? "Buscar cliente o actuación..."
                  : activeView === 'servicios'
                    ? "Buscar cliente o servicio..."
                    : "Buscar en días..."
              }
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

          <div className="filter-pills">
            {(activeView === 'clientes' || activeView === 'servicios') && (
              <>
                <button 
                  className={`pill-btn ${filter === 'Todos' && !selectedDayFilter ? 'active' : ''}`}
                  onClick={() => { setFilter('Todos'); setSelectedDayFilter(null); }}
                >
                  Todos ({totalActuaciones})
                </button>
                <button 
                  className={`pill-btn ${filter === 'Pendientes' ? 'active' : ''}`}
                  onClick={() => setFilter('Pendientes')}
                >
                  Pendientes ({pendientesCount})
                </button>
                <button 
                  className={`pill-btn ${filter === 'Completos' ? 'active' : ''}`}
                  onClick={() => setFilter('Completos')}
                >
                  Completos ({completadosCount})
                </button>
                <button
                  type="button"
                  className={`pill-btn btn-sort-tareas ${clientSortOrder ? 'active-az' : ''}`}
                  onClick={() => {
                    const next = clientSortOrder === 'az' ? 'za' : 'az';
                    setClientSortOrder(next);
                    localStorage.setItem('tareas_client_sort_order', next);
                  }}
                  title={
                    clientSortOrder === 'az'
                      ? 'Orden alfabético A-Z por cliente. Clic para cambiar a Z-A'
                      : 'Orden alfabético Z-A por cliente. Clic para cambiar a A-Z'
                  }
                >
                  {clientSortOrder === 'za' ? (
                    <>
                      <ArrowUpZA size={15} />
                      <span>Z-A</span>
                    </>
                  ) : (
                    <>
                      <ArrowDownAZ size={15} />
                      <span>A-Z</span>
                    </>
                  )}
                </button>
              </>
            )}

            {/* Mobile Mini Calendar Toggle Button */}
            <button 
              type="button"
              className={`pill-btn mobile-cal-btn ${selectedDayFilter || showMobileCal ? 'active' : ''}`}
              onClick={() => setShowMobileCal(!showMobileCal)}
            >
              <CalendarIcon size={14} style={{ marginRight: '6px' }} />
              {selectedDayFilter ? `Día ${selectedDayFilter}` : 'Calendario'}
              {Object.keys(completedTasksByDay).length > 0 && (
                <span className="cal-days-badge">{Object.keys(completedTasksByDay).length}</span>
              )}
            </button>

            {/* PDF Export Button */}
            <button 
              type="button"
              className="pill-btn btn-export-pdf-tareas"
              onClick={() => {
                if (selectedDayFilter) {
                  setExportMode('dia');
                  setExportDay(selectedDayFilter);
                } else {
                  setExportMode('mes');
                  const daysWithTasks = Object.keys(completedTasksByDay).map(Number).sort((a, b) => a - b);
                  setExportDay(daysWithTasks[0] || new Date().getDate());
                }
                setIsExportModalOpen(true);
              }}
              title="Exportar informe de actuaciones a PDF"
            >
              <FileDown size={14} style={{ marginRight: '6px' }} />
              Exportar PDF
            </button>

            {/* Clear Months Button */}
            <button 
              type="button"
              className="pill-btn"
              onClick={() => setIsClearMonthsModalOpen(true)}
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                color: 'var(--color-danger, #ef4444)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title="Vaciar o limpiar tareas de meses anteriores"
            >
              <Trash2 size={14} />
              Limpiar Meses
            </button>
          </div>
        </div>

        {/* Mobile Mini Calendar dropdown */}
        {showMobileCal && (
          <div className="mobile-mini-cal-container animate-fade-in">
            <MiniCalendar 
              currentMonth={currentMonth} 
              currentYear={currentYear} 
              completedTasksByDay={completedTasksByDay} 
              selectedDayFilter={selectedDayFilter} 
              onSelectDay={(day) => {
                setSelectedDayFilter(day);
                if (day !== null) setShowMobileCal(false);
              }} 
            />
          </div>
        )}

        {/* Day Filter Banner */}
        {selectedDayFilter && (
          <div className="day-filter-banner animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CalendarIcon size={18} color="var(--accent-tareas)" />
              <span>
                Mostrando actuaciones realizadas el <strong>{selectedDayFilter} de {currentMonth} {currentYear}</strong>
                {' '}(<strong>{completedTasksByDay[selectedDayFilter] || 0}</strong> {completedTasksByDay[selectedDayFilter] === 1 ? 'actuación' : 'actuaciones'})
              </span>
            </div>
            <button 
              type="button"
              className="btn-clear-day-filter" 
              onClick={() => setSelectedDayFilter(null)}
            >
              <X size={14} /> Ver todo el mes
            </button>
          </div>
        )}

        {/* Content Views: "Por Días" vs "Clientes" */}
        {activeView === 'dias' ? (
          <div className="taskflow-days-view">
            {filteredDaysChronological.length === 0 ? (
              <div className="dash-recurrent-empty animate-fade-in" style={{ margin: '32px' }}>
                <CalendarIcon size={44} color="var(--text-faint)" />
                <p style={{ margin: '8px 0 0', fontWeight: '700', color: 'var(--text-main)', fontSize: '1.05rem' }}>
                  {searchQuery 
                    ? `No se encontraron actuaciones para "${searchQuery}"`
                    : `Aún no hay actuaciones completadas en ${currentMonth} ${currentYear}`
                  }
                </p>
                <p style={{ margin: '4px 0 16px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {searchQuery 
                    ? 'Prueba a buscar otro cliente o actuación.'
                    : 'Ve a la pestaña Clientes y completa las tareas que vayas realizando.'
                  }
                </p>
                {!searchQuery && (
                  <button 
                    type="button" 
                    className="pill-btn active"
                    onClick={() => setActiveView('clientes')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <LayoutGrid size={15} /> Ver Fichas de Clientes
                  </button>
                )}
              </div>
            ) : (
              filteredDaysChronological.map(day => {
                const totalTasksDay = day.clientsList.reduce((acc, c) => acc + c.tasks.length, 0);
                return (
                  <div key={day.dayNum} className="tf-day-card animate-fade-in">
                    {/* Day Header */}
                    <div className="tf-day-header">
                      <div className="tf-day-title-wrap">
                        <div className="tf-day-badge">
                          <span className="tf-day-num">{day.dayNum}</span>
                          <span className="tf-day-month">{currentMonth.substring(0, 3)}</span>
                        </div>
                        <div>
                          <h3 className="tf-day-name">{day.dayOfWeek}, {day.dateFormatted}</h3>
                          <p className="tf-day-subtitle">
                            {day.clientsList.length} {day.clientsList.length === 1 ? 'cliente atendido' : 'clientes atendidos'} · <strong>{totalTasksDay}</strong> {totalTasksDay === 1 ? 'actuación realizada' : 'actuaciones realizadas'}
                          </p>
                        </div>
                      </div>

                      <button 
                        type="button"
                        className="tf-day-pdf-btn"
                        onClick={() => {
                          setExportMode('dia');
                          setExportDay(day.dayNum);
                          setIsExportModalOpen(true);
                        }}
                        title={`Exportar actuaciones del día ${day.dayNum} a PDF`}
                      >
                        <FileDown size={14} /> PDF Día {day.dayNum}
                      </button>
                    </div>

                    {/* Clients for this Day */}
                    <div className="tf-day-clients-grid">
                      {day.clientsList.map(c => (
                        <div key={c.clientName} className="tf-day-client-item">
                          <div className="tf-day-client-top">
                            <div className="tf-day-client-avatar">
                              {c.clientName.substring(0, 2).toUpperCase()}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <h4 className="tf-day-client-title" title={c.clientName}>{c.clientName}</h4>
                              <span className="tf-day-client-count">{c.tasks.length} {c.tasks.length === 1 ? 'actuación' : 'actuaciones'}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openMapsForClient(c.clientName)}
                              style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                padding: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                color: '#0284c7'
                              }}
                              title={`Cómo llegar a ${c.clientName} (Google Maps / Waze)`}
                            >
                              <Navigation size={15} />
                            </button>
                            {c.notas && (
                              <div title={c.notas} style={{ cursor: 'help' }}>
                                <MessageSquare size={16} color="var(--color-danger)" />
                              </div>
                            )}
                          </div>

                          <div className="tf-day-tasks-list">
                            {c.tasks.map(task => (
                              <div key={task.id} className="tf-day-task-chip">
                                <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                                <span>{task.name}</span>
                              </div>
                            ))}
                          </div>

                          {c.notas && (
                            <div className="tf-day-notes">
                              💬 {c.notas}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : activeView === 'servicios' ? (
          /* Vista agrupada Por Servicios */
          <div className="tf-services-view animate-fade-in">
            {servicesGrouped.length === 0 ? (
              <div className="dash-recurrent-empty animate-fade-in" style={{ margin: '32px' }}>
                <Layers size={44} color="var(--text-faint)" />
                <p style={{ margin: '8px 0 0', fontWeight: '700', color: 'var(--text-main)', fontSize: '1.05rem' }}>
                  No hay servicios programados en {currentMonth} {currentYear}
                </p>
                <p style={{ margin: '4px 0 16px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Añade una planificación de cliente para ver aquí el desglose por tipo de servicio.
                </p>
              </div>
            ) : (
              <>
                {/* Resumen superior de carga por servicio */}
                <div className="tf-services-summary">
                  <button
                    type="button"
                    className={`tf-service-summary-pill ${!selectedServiceFilter ? 'active' : ''}`}
                    style={{ '--svc-color': '#4f46e5', '--svc-bg': 'rgba(79, 70, 229, 0.1)', '--svc-border': 'rgba(79, 70, 229, 0.35)' }}
                    onClick={() => setSelectedServiceFilter(null)}
                  >
                    <div className="tf-svc-pill-top">
                      <span className="tf-svc-pill-icon"><Layers size={14} /></span>
                      <span className="tf-svc-pill-name">Todos</span>
                    </div>
                    <div className="tf-svc-pill-stats">
                      <span className="tf-svc-pill-rem">{pendientesCount > 0 ? `Quedan ${pendientesCount}` : '¡Todo hecho!'}</span>
                      <span className="tf-svc-pill-frac">{completadosCount}/{totalActuaciones}</span>
                    </div>
                    <div className="tf-svc-mini-bar">
                      <div className="tf-svc-mini-fill" style={{ width: `${globalProgress}%` }} />
                    </div>
                  </button>

                  {servicesGrouped.map(s => {
                    const theme = getServiceTheme(s.serviceName);
                    const Icon = theme.icon;
                    const isSelected = selectedServiceFilter === s.key;
                    const allDone = s.pending === 0 && s.total > 0;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        className={`tf-service-summary-pill ${isSelected ? 'active' : ''} ${allDone ? 'all-done' : ''}`}
                        style={{ '--svc-color': theme.color, '--svc-bg': theme.bg, '--svc-border': theme.border }}
                        onClick={() => setSelectedServiceFilter(isSelected ? null : s.key)}
                        title={`${s.serviceName}: ${s.completed} hechas de ${s.total} (quedan ${s.pending})`}
                      >
                        <div className="tf-svc-pill-top">
                          <span className="tf-svc-pill-icon"><Icon size={14} /></span>
                          <span className="tf-svc-pill-name">{s.serviceName}</span>
                        </div>
                        <div className="tf-svc-pill-stats">
                          <span className="tf-svc-pill-rem">{allDone ? '¡Hecho!' : `Quedan ${s.pending}`}</span>
                          <span className="tf-svc-pill-frac">{s.completed}/{s.total}</span>
                        </div>
                        <div className="tf-svc-mini-bar">
                          <div className="tf-svc-mini-fill" style={{ width: `${s.percentage}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Grid de bloques por servicio */}
                {(() => {
                  const displayedServices = servicesGrouped.filter(s => {
                    if (selectedServiceFilter && s.key !== selectedServiceFilter) return false;
                    if (!selectedServiceFilter && s.visibleItems.length === 0) return false;
                    return true;
                  });

                  if (displayedServices.length === 0) {
                    return (
                      <div className="dash-recurrent-empty animate-fade-in" style={{ margin: '24px 0' }}>
                        <Layers size={40} color="var(--text-faint)" />
                        <p style={{ margin: '8px 0 0', fontWeight: '700', color: 'var(--text-main)' }}>
                          No hay actuaciones que coincidan con el filtro actual
                        </p>
                        <p style={{ margin: '4px 0 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                          Prueba cambiando de Todos / Pendientes / Completos o limpiando la búsqueda.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className={`tf-services-grid ${selectedServiceFilter ? 'single-focus' : ''}`}>
                      {displayedServices.map(s => {
                        const theme = getServiceTheme(s.serviceName);
                        const Icon = theme.icon;
                        const allDone = s.pending === 0 && s.total > 0;
                        return (
                          <div
                            key={s.key}
                            className={`tf-service-card ${allDone ? 'all-done' : ''}`}
                            style={{ '--svc-color': theme.color, '--svc-bg': theme.bg, '--svc-border': theme.border }}
                          >
                            <div className="tf-service-card-header">
                              <div className="tf-service-header-top">
                                <div className="tf-service-title-wrap">
                                  <div className="tf-service-icon-box">
                                    <Icon size={18} />
                                  </div>
                                  <div>
                                    <h3>{s.serviceName}</h3>
                                    <p>
                                      {s.completed} de {s.total} completadas ·{' '}
                                      <strong>{allDone ? '¡Todo al día!' : `Quedan ${s.pending}`}</strong>
                                    </p>
                                  </div>
                                </div>
                                <span className="tf-service-pct-badge">{s.percentage}%</span>
                              </div>
                              <div className="tf-service-progress-bar">
                                <div className="tf-service-progress-fill" style={{ width: `${s.percentage}%` }} />
                              </div>
                            </div>

                            <div className="tf-service-list">
                              {s.visibleItems.length === 0 ? (
                                <div className="tf-service-empty-list">
                                  Sin actuaciones en este filtro ({filter}).
                                </div>
                              ) : (
                                s.visibleItems.map(item => {
                                  const status = item.task.status;
                                  const isCompleted = status === 'completed';
                                  const isSkipped = status === 'skipped';
                                  return (
                                    <div
                                      key={`${item.tareaId}-${item.task.id}`}
                                      className={`tf-service-row ${isCompleted ? 'completed' : isSkipped ? 'skipped' : ''}`}
                                    >
                                      <div
                                        className="tf-service-row-left"
                                        onClick={() => toggleTask(item.tareaId, item.task.id)}
                                        title="Pulsar para marcar / desmarcar como realizada"
                                      >
                                        {isCompleted ? (
                                          <CheckCircle2 size={18} color="#22c55e" className="check-icon" />
                                        ) : isSkipped ? (
                                          <MinusCircle size={18} color="#94a3b8" className="check-icon" />
                                        ) : (
                                          <div className="empty-circle"></div>
                                        )}
                                        <div className="tf-service-client-info">
                                          <span className="tf-service-client-name">{item.clientName}</span>
                                          {item.subLabel && (
                                            <span className="tf-service-sublabel">{item.subLabel}</span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="tf-service-row-actions">
                                        {item.task.date && (
                                          <span className="tf-service-date-badge">{item.task.date}</span>
                                        )}
                                        {item.notas && (
                                          <span title={item.notas} style={{ display: 'inline-flex', alignItems: 'center', cursor: 'help' }}>
                                            <MessageSquare size={14} color="var(--color-danger)" />
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          className="tf-service-nav-btn"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openMapsForClient(item.clientName);
                                          }}
                                          title={`Cómo llegar a ${item.clientName} (Google Maps / Waze)`}
                                        >
                                          <Navigation size={14} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        ) : (
          /* Vista Clientes con Organizador Alfabético A-Z */
          <div className="tf-clients-view">
            {/* Indicador flotante de letra durante el scroll */}
            {availableClientLetters.length > 1 && (
              <div
                className={`tf-scroll-letter-bubble ${isScrollingLetters ? 'visible' : ''}`}
                aria-hidden="true"
              >
                <span className="tf-scroll-bubble-letter">{currentScrollLetter}</span>
                <span className="tf-scroll-bubble-label">Letra</span>
              </div>
            )}

            {/* Barra horizontal de salto rápido A-Z */}
            {availableClientLetters.length > 1 && (
              <div className="tf-alphabet-strip" role="navigation" aria-label="Índice alfabético de clientes">
                {availableClientLetters.map(letter => (
                  <button
                    key={letter}
                    type="button"
                    className={`tf-alphabet-pill ${currentScrollLetter === letter ? 'active' : ''}`}
                    onClick={() => scrollToClientLetter(letter)}
                    title={`Saltar a la letra ${letter}`}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}

            {/* Listado agrupado por letra inicial */}
            <div className="tf-clients-scroll-area" ref={clientsScrollRef}>
              {groupedTareasByLetter.length === 0 ? (
                <div className="dash-recurrent-empty animate-fade-in" style={{ margin: '24px 0' }}>
                  <LayoutGrid size={42} color="var(--text-faint)" />
                  <p style={{ margin: '8px 0 0', fontWeight: '700', color: 'var(--text-main)' }}>
                    No se encontraron clientes en {currentMonth} {currentYear}
                  </p>
                  <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Prueba cambiando el filtro ({filter}) o limpiando la búsqueda.
                  </p>
                </div>
              ) : (
                groupedTareasByLetter.map(({ letter, items }) => (
                  <div
                    key={letter}
                    id={`tf-letter-sec-${letter}`}
                    className="tf-letter-section"
                    data-letter={letter}
                  >
                    <div className="tf-letter-section-header">
                      <span className="tf-letter-badge">{letter}</span>
                      <span className="tf-letter-count">
                        {items.length} {items.length === 1 ? 'cliente' : 'clientes'}
                      </span>
                      <div className="tf-letter-divider-line" />
                    </div>

                    <div className="taskflow-grid tf-letter-grid">
                      {items.map(tarea => {
                        const { total, completed, completedOrSkipped, percentage } = getProgressInfo(tarea);
                        const isFullyCompleted = total > 0 && percentage === 100;
                        
                        let cardColorClass = '';
                        if (isFullyCompleted) {
                          cardColorClass = 'status-completed'; // Rojo — completado
                        } else if (completed > 0) {
                          cardColorClass = 'status-partial'; // Amarillo — en progreso parcial
                        } else {
                          cardColorClass = 'status-pending'; // Verde — pendiente
                        }

                        return (
                          <div key={tarea.id} className={`tf-card ${cardColorClass}`}>
                            <div className="tf-card-header">
                              <div className="tf-card-title">
                                <h3>{tarea.clientName} {isFullyCompleted && <CheckCircle2 size={16} color="#dc2626" className="inline-check"/>}</h3>
                                <p>
                                  {completed} de {total} completadas ({percentage}%)
                                </p>
                              </div>
                              <div className="tf-card-actions" style={{position: 'relative'}}>
                                <button
                                  type="button"
                                  onClick={() => openMapsForClient(tarea.clientName)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: '#0284c7'
                                  }}
                                  title={`Cómo llegar a ${tarea.clientName} (Google Maps / Waze)`}
                                >
                                  <Navigation size={16} />
                                </button>
                                <MessageSquare size={16} color={tarea.notas ? "var(--color-danger)" : "var(--text-faint)"} style={{cursor: 'pointer'}} onClick={() => addNote(tarea.id)}/>
                                <MoreVertical 
                                  size={16} 
                                  color="var(--text-faint)" 
                                  style={{cursor: 'pointer'}} 
                                  onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === tarea.id ? null : tarea.id); }}
                                />
                                {openMenuId === tarea.id && (
                                  <div className="card-menu-dropdown" style={{
                                    position: 'absolute', right: 0, top: '24px', 
                                    background: 'var(--bg-card)', border: '1px solid var(--border)', 
                                    borderRadius: '8px', padding: '6px', zIndex: 10, 
                                    boxShadow: 'var(--shadow-lg)', display: 'flex', flexDirection: 'column',
                                    minWidth: '160px', gap: '4px'
                                  }}>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveOrDuplicate(tarea.id, 'duplicate'); setOpenMenuId(null); }} style={{background: 'none', border: 'none', textAlign: 'left', padding: '8px', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-main)', borderRadius: '4px'}}>Duplicar a otro mes</button>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveOrDuplicate(tarea.id, 'move'); setOpenMenuId(null); }} style={{background: 'none', border: 'none', textAlign: 'left', padding: '8px', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-main)', borderRadius: '4px'}}>Mover a otro mes</button>
                                    <div style={{height: '1px', background: 'var(--border-light)', margin: '2px 0'}} />
                                    <button type="button" onClick={(e) => { e.stopPropagation(); deleteCard(tarea.id); setOpenMenuId(null); }} style={{background: 'none', border: 'none', textAlign: 'left', padding: '8px', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--color-danger)', borderRadius: '4px'}}>Eliminar ficha</button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="tf-tasks">
                              {tarea.tasks.map(task => (
                                <div 
                                  key={task.id} 
                                  className={`tf-task-row ${task.status === 'completed' ? 'completed' : task.status === 'skipped' ? 'skipped' : ''}`}
                                >
                                  <div className="tf-task-left" onClick={() => toggleTask(tarea.id, task.id)}>
                                    {task.status === 'completed' ? (
                                      <CheckCircle2 size={18} color="#22c55e" className="check-icon" />
                                    ) : task.status === 'skipped' ? (
                                      <MinusCircle size={18} color="#94a3b8" className="check-icon" />
                                    ) : (
                                      <div className="empty-circle"></div>
                                    )}
                                    <span className="tf-task-name">{task.name}</span>
                                  </div>
                                  {task.date && (
                                    <input 
                                      type="date" 
                                      className="tf-task-date-input"
                                      value={(() => {
                                        if (task.date === 'Hoy') return new Date().toISOString().split('T')[0];
                                        const parts = task.date.split('/');
                                        if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
                                        return '';
                                      })()}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={(e) => changeTaskDate(tarea.id, task.id, e.target.value)} 
                                    />
                                  )}
                                  <div className="tf-task-right">
                                    <Trash2 size={14} className="action-icon" style={{cursor: 'pointer'}} onClick={(e) => { e.stopPropagation(); deleteTask(tarea.id, task.id); }} />
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="btn-add-actuacion" style={{position: 'relative', padding: 0}}>
                              <select 
                                style={{width: '100%', appearance: 'none', background: 'transparent', border: 'none', padding: '12px', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-muted)', outline: 'none', cursor: 'pointer', textAlign: 'center'}}
                                onChange={(e) => {
                                  if (e.target.value === '__custom__') {
                                    const customTask = window.prompt('Introduce el nombre de la nueva actuación:');
                                    if (customTask && customTask.trim()) {
                                      addTask(tarea.id, customTask.trim());
                                    }
                                    e.target.value = "";
                                  } else if (e.target.value) {
                                    addTask(tarea.id, e.target.value);
                                    e.target.value = ""; // Reset
                                  }
                                }}
                              >
                                <option value="">+ Añadir actuación desglosada</option>
                                {availableTaskOptions.map((tName) => (
                                  <option key={tName} value={tName}>{tName}</option>
                                ))}
                                <option value="__custom__">✏️ Otra actuación personalizada...</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modal Nueva Planificación */}
      {isModalOpen && createPortal(
        <div className="modal-overlay" style={{position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'var(--bg-modal-overlay)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999}}>
          <div className="modal-content animate-fade-in" style={{background: 'var(--bg-card-glass)', border: '1px solid var(--border-light)', padding: '24px', borderRadius: '24px', width: '90%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', boxShadow: 'var(--shadow-lg)'}}>
            <h2 style={{color: 'var(--text-main)', marginBottom: '20px', fontSize: '1.3rem', fontWeight: '800'}}>Nueva Planificación</h2>
            
            <div style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>

              {/* 1. CLIENTE */}
              <div>
                <label style={{display: 'block', marginBottom: '8px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)'}}>NOMBRE DEL CLIENTE</label>
                <select 
                  value={newClientData.id}
                  onChange={(e) => {
                    let val = e.target.value;
                    let cName = '';
                    if (val === '_custom_') {
                      const manual = window.prompt("Introduce el nombre del cliente puntual:");
                      if (manual && manual.trim()) {
                        val = '_custom_';
                        cName = manual.trim();
                      } else {
                        val = '';
                      }
                    } else if (val) {
                      const client = clientesGlobales.find(c => c.id === val);
                      cName = client ? client.name : '';
                    }
                    setNewClientData({...newClientData, id: val, name: cName});
                  }}
                  style={{width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-input)', outline: 'none', background: 'var(--bg-input)'}}
                >
                  <option value="">Seleccionar cliente...</option>
                  <option value="_custom_" style={{fontWeight: 'bold', color: 'var(--accent-estadisticas)'}}>+ Escribir cliente puntual...</option>
                  {clientesGlobales.filter(c => isClienteActivo(c) || c.id === newClientData.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {newClientData.id === '_custom_' && (
                  <div style={{marginTop: '8px', padding: '8px', background: 'var(--bg-main)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)'}}>
                    <span style={{fontWeight: 'bold'}}>Puntual:</span> {newClientData.name}
                  </div>
                )}
              </div>

              {/* 2. TAREAS (collapsible) */}
              {newClientData.frecuencia !== 'semanal' && (
                <div>
                  <button
                    type="button"
                    onClick={() => setTasksOpen(o => !o)}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px 16px', borderRadius: tasksOpen ? '12px 12px 0 0' : '12px',
                      border: '1px solid var(--border-input)', background: tasksOpen ? 'var(--bg-main)' : 'var(--bg-card)',
                      cursor: 'pointer', fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-secondary)'
                    }}
                  >
                    <span>TAREAS A REALIZAR {selectedTasks.length > 0 && <span style={{background:'var(--accent-workapp)', color:'var(--text-on-primary)', borderRadius:'999px', padding:'1px 8px', fontSize:'0.75rem', marginLeft:'6px'}}>{selectedTasks.length}</span>}</span>
                    <span style={{transition: 'transform 0.2s', display:'inline-block', transform: tasksOpen ? 'rotate(180deg)' : 'rotate(0deg)'}}><ChevronDownIcon /></span>
                  </button>
                  {tasksOpen && (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', background: 'var(--bg-input)', borderRadius: '0 0 12px 12px', border: '1px solid var(--border-input)', borderTop: 'none'}}>
                      {defaultTasksList.map((tName) => (
                        <label key={tName} style={{display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-secondary)'}}>
                          <input 
                            type="checkbox" 
                            checked={selectedTasks.includes(tName)}
                            onChange={() => toggleModalTask(tName)}
                            style={{width: '18px', height: '18px', accentColor: '#e11d48'}}
                          /> {tName}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3. FRECUENCIA */}
              <div>
                <label style={{display: 'block', marginBottom: '8px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)'}}>FRECUENCIA DE VISITA</label>
                <select 
                  value={newClientData.frecuencia}
                  onChange={(e) => setNewClientData({...newClientData, frecuencia: e.target.value})}
                  style={{width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-input)', outline: 'none', background: 'var(--bg-input)'}}
                >
                  <option value="mensual">Mensual Fijo (Se añade a los meses)</option>
                  <option value="semanal">Semanal (Se divide en 4 semanas automáticamente)</option>
                  <option value="puntual">Puntual (Añadir solo a un mes específico)</option>
                </select>
              </div>

              {/* RANGO DE MESES (si no es puntual) */}
              {newClientData.frecuencia !== 'puntual' && (
                <div>
                  <label style={{display: 'block', marginBottom: '8px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)'}}>
                    RANGO DE MESES A GENERAR
                  </label>
                  <select 
                    value={planRange}
                    onChange={(e) => setPlanRange(e.target.value)}
                    style={{width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-input)', outline: 'none', background: 'var(--bg-input)'}}
                  >
                    <option value="from_current">A partir de este mes ({currentMonth}) hasta fin de año (Recomendado)</option>
                    <option value="all_year">Todo el año completo (Enero a Diciembre)</option>
                  </select>
                  <p style={{fontSize: '0.78rem', color: 'var(--text-muted)', margin: '6px 0 0 0'}}>
                    Si seleccionas a partir de este mes, no creará tareas en meses anteriores que ya pasaron.
                  </p>
                </div>
              )}

              {/* 4. MES ESPECÍFICO (solo si puntual) */}
              {newClientData.frecuencia === 'puntual' && (
                <div>
                  <label style={{display: 'block', marginBottom: '8px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)'}}>MES ESPECÍFICO</label>
                  <select 
                    value={newClientData.month}
                    onChange={(e) => setNewClientData({...newClientData, month: e.target.value})}
                    style={{width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-input)', outline: 'none', background: 'var(--bg-input)'}}
                  >
                    {months.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                </div>
              )}

            </div>

            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '32px'}}>
              <button 
                onClick={() => setIsModalOpen(false)}
                style={{padding: '12px 24px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text-secondary)', fontWeight: '700', cursor: 'pointer'}}
              >
                Cancelar
              </button>
              <button 
                onClick={handleSavePlanning}
                style={{padding: '12px 24px', borderRadius: '12px', border: 'none', background: 'var(--accent-workapp)', color: 'var(--text-on-primary)', fontWeight: '700', cursor: 'pointer', boxShadow: 'var(--shadow-md)'}}
              >
                Guardar Cliente
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Exportar PDF */}
      {isExportModalOpen && createPortal(
        <div 
          className="modal-overlay" 
          style={{position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'var(--bg-modal-overlay)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'}}
          onClick={() => setIsExportModalOpen(false)}
        >
          <div 
            className="modal-content animate-fade-in" 
            style={{background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '28px', borderRadius: '24px', width: '100%', maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto', boxShadow: 'var(--shadow-xl)'}}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                <div style={{width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4f46e5'}}>
                  <FileDown size={22} />
                </div>
                <div>
                  <h2 style={{margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)'}}>
                    Exportar Informe PDF
                  </h2>
                  <p style={{margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)'}}>
                    {currentMonth} {currentYear} · Actuaciones por día
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsExportModalOpen(false)}
                style={{background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px'}}
              >
                <X size={20} />
              </button>
            </div>

            {/* Scope Selection */}
            <div style={{display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px'}}>
              <label style={{fontSize: '0.82rem', fontWeight: '700', color: 'var(--text-secondary)'}}>
                SELECCIONA EL ALCANCE DEL INFORME
              </label>

              {/* Option 1: Mes completo */}
              <div 
                onClick={() => setExportMode('mes')}
                style={{
                  padding: '14px 16px',
                  borderRadius: '14px',
                  border: exportMode === 'mes' ? '2px solid #4f46e5' : '1px solid var(--border)',
                  background: exportMode === 'mes' ? '#f5f3ff' : 'var(--bg-input)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{
                  width: '20px', height: '20px', borderRadius: '50%',
                  border: exportMode === 'mes' ? '6px solid #4f46e5' : '2px solid var(--border-input)',
                  background: '#fff',
                  flexShrink: 0
                }} />
                <div>
                  <div style={{fontWeight: '700', fontSize: '0.92rem', color: exportMode === 'mes' ? '#4f46e5' : 'var(--text-main)'}}>
                    Mes Completo ({currentMonth} {currentYear})
                  </div>
                  <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px'}}>
                    Desglose cronológico día a día con todos los clientes y tareas
                  </div>
                </div>
              </div>

              {/* Option 2: Día específico */}
              <div 
                onClick={() => setExportMode('dia')}
                style={{
                  padding: '14px 16px',
                  borderRadius: '14px',
                  border: exportMode === 'dia' ? '2px solid #4f46e5' : '1px solid var(--border)',
                  background: exportMode === 'dia' ? '#f5f3ff' : 'var(--bg-input)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                  <div style={{
                    width: '20px', height: '20px', borderRadius: '50%',
                    border: exportMode === 'dia' ? '6px solid #4f46e5' : '2px solid var(--border-input)',
                    background: '#fff',
                    flexShrink: 0
                  }} />
                  <div>
                    <div style={{fontWeight: '700', fontSize: '0.92rem', color: exportMode === 'dia' ? '#4f46e5' : 'var(--text-main)'}}>
                      Día Específico
                    </div>
                    <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px'}}>
                      Solo las actuaciones realizadas en una fecha concreta
                    </div>
                  </div>
                </div>

                {exportMode === 'dia' && (
                  <div style={{paddingLeft: '32px'}} onClick={e => e.stopPropagation()}>
                    <select
                      value={exportDay}
                      onChange={(e) => setExportDay(Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1.5px solid #c7d2fe',
                        background: '#fff',
                        fontSize: '0.88rem',
                        fontWeight: '600',
                        color: 'var(--text-main)',
                        outline: 'none'
                      }}
                    >
                      {Array.from({ length: new Date(currentYear, monthIdx + 1, 0).getDate() }, (_, i) => i + 1).map(d => {
                        const count = completedTasksByDay[d] || 0;
                        return (
                          <option key={d} value={d}>
                            Día {d} de {currentMonth} {count > 0 ? `· (${count} actuaciones realizadas)` : '(Sin actuaciones)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {/* Extra: Incluir pendientes */}
              <label style={{display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 4px', fontSize: '0.84rem', color: 'var(--text-secondary)', fontWeight: '600'}}>
                <input 
                  type="checkbox"
                  checked={exportIncludePending}
                  onChange={(e) => setExportIncludePending(e.target.checked)}
                  style={{width: '18px', height: '18px', accentColor: '#4f46e5'}}
                />
                Incluir anexo con clientes y tareas pendientes del mes
              </label>
            </div>

            {/* Actions */}
            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '16px', borderTop: '1px solid var(--border-light)'}}>
              <button 
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                style={{
                  padding: '10px 18px',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                  fontWeight: '700',
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
              <button 
                type="button"
                onClick={handleExportPDF}
                style={{
                  padding: '10px 22px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)',
                  color: '#ffffff',
                  fontWeight: '700',
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)'
                }}
              >
                <FileDown size={17} /> Descargar PDF
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Vaciar / Limpiar Meses */}
      {isClearMonthsModalOpen && createPortal(
        <div 
          className="modal-overlay" 
          style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            backgroundColor: 'var(--bg-modal-overlay)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999, padding: '16px'
          }}
          onClick={() => !isClearing && setIsClearMonthsModalOpen(false)}
        >
          <div 
            className="modal-content animate-fade-in" 
            style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)',
              padding: '28px', borderRadius: '24px', width: '100%', maxWidth: '580px',
              maxHeight: '90vh', overflowY: 'auto', boxShadow: 'var(--shadow-xl)'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                <div style={{
                  width: '42px', height: '42px', borderRadius: '12px',
                  background: 'rgba(239, 68, 68, 0.12)', color: 'var(--color-danger, #ef4444)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Trash2 size={22} />
                </div>
                <div>
                  <h2 style={{margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)'}}>
                    Vaciar / Limpiar Meses
                  </h2>
                  <p style={{margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)'}}>
                    Año {currentYear} · Borrado masivo de tareas planificadas
                  </p>
                </div>
              </div>
              <button 
                onClick={() => !isClearing && setIsClearMonthsModalOpen(false)}
                style={{background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px'}}
                disabled={isClearing}
              >
                <X size={20} />
              </button>
            </div>

            {/* Information Banner */}
            <div style={{
              background: 'var(--bg-main)', border: '1px solid var(--border)',
              borderRadius: '12px', padding: '12px 14px', marginBottom: '18px',
              fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.45'
            }}>
              💡 <strong>Limpieza rápida:</strong> Si empezaste en <strong>Agosto</strong> a usar el módulo o tienes meses anteriores con tareas de prueba que inflan tus estadísticas, márcalos aquí para eliminarlos todos a la vez sin tener que ir ficha por ficha.
            </div>

            {/* Quick Presets */}
            <div style={{marginBottom: '16px'}}>
              <label style={{fontSize: '0.78rem', fontWeight: '700', color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '8px'}}>
                Acciones rápidas de selección
              </label>
              <div style={{display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
                <button
                  type="button"
                  onClick={() => setSelectedMonthsToClear(['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio'])}
                  style={{
                    padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '700',
                    background: 'rgba(239, 68, 68, 0.1)', color: 'var(--color-danger, #ef4444)',
                    border: '1px solid rgba(239, 68, 68, 0.3)', cursor: 'pointer'
                  }}
                >
                  🧹 Meses antes de Agosto (Ene - Jul)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonthsToClear([])}
                  style={{
                    padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600',
                    background: 'var(--bg-input)', color: 'var(--text-secondary)',
                    border: '1px solid var(--border)', cursor: 'pointer'
                  }}
                >
                  Deseleccionar todo
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonthsToClear(months.map(m => m.id))}
                  style={{
                    padding: '6px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600',
                    background: 'var(--bg-input)', color: 'var(--text-secondary)',
                    border: '1px solid var(--border)', cursor: 'pointer'
                  }}
                >
                  Seleccionar todos
                </button>
              </div>
            </div>

            {/* Months List / Grid */}
            <div style={{marginBottom: '20px'}}>
              <label style={{fontSize: '0.78rem', fontWeight: '700', color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '8px'}}>
                Selecciona los meses a vaciar ({selectedMonthsToClear.length} seleccionados)
              </label>
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                gap: '8px', maxHeight: '240px', overflowY: 'auto', padding: '4px'
              }}>
                {months.map(m => {
                  const isChecked = selectedMonthsToClear.includes(m.id);
                  const countInMonth = tareas.filter(t => t.month === m.id).length;

                  return (
                    <div 
                      key={m.id}
                      onClick={() => {
                        setSelectedMonthsToClear(prev => 
                          prev.includes(m.id) ? prev.filter(x => x !== m.id) : [...prev, m.id]
                        );
                      }}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '10px 12px', borderRadius: '10px',
                        border: isChecked ? '1.5px solid var(--color-danger, #ef4444)' : '1px solid var(--border)',
                        background: isChecked ? 'rgba(239, 68, 68, 0.06)' : 'var(--bg-input)',
                        cursor: 'pointer', transition: 'all 0.15s'
                      }}
                    >
                      <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} 
                          style={{accentColor: 'var(--color-danger, #ef4444)', width: '16px', height: '16px', cursor: 'pointer'}}
                        />
                        <span style={{
                          fontSize: '0.88rem', fontWeight: isChecked ? '700' : '500',
                          color: isChecked ? 'var(--color-danger, #ef4444)' : 'var(--text-main)'
                        }}>
                          {m.label}
                        </span>
                      </div>
                      <span style={{
                        fontSize: '0.72rem', fontWeight: '700', padding: '2px 6px', borderRadius: '6px',
                        background: countInMonth > 0 ? (isChecked ? 'rgba(239, 68, 68, 0.15)' : 'var(--border)') : 'transparent',
                        color: countInMonth > 0 ? (isChecked ? 'var(--color-danger, #ef4444)' : 'var(--text-muted)') : 'var(--text-faint)'
                      }}>
                        {countInMonth > 0 ? `${countInMonth} cl.` : '0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Warning if August or later is selected */}
            {selectedMonthsToClear.some(m => ['Agosto', 'Septiembre'].includes(m)) && (
              <div style={{
                background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '10px', padding: '10px 14px', marginBottom: '16px',
                fontSize: '0.8rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <span>⚠️</span>
                <span><strong>Atención:</strong> Has seleccionado Agosto o Septiembre. Si vacías estos meses se borrarán las tareas que ya tengas realizadas o registradas en ellos.</span>
              </div>
            )}

            {/* Impact Summary */}
            <div style={{
              background: 'var(--bg-main)', borderRadius: '12px', padding: '12px 16px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: '20px', border: '1px solid var(--border)'
            }}>
              <div>
                <div style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>IMPACTO DE LA LIMPIEZA</div>
                <div style={{fontSize: '0.95rem', fontWeight: '800', color: selectedMonthsToClear.length > 0 ? 'var(--color-danger, #ef4444)' : 'var(--text-main)'}}>
                  {tareas.filter(t => selectedMonthsToClear.includes(t.month)).length} fichas de clientes a eliminar
                </div>
              </div>
              <div style={{textAlign: 'right'}}>
                <div style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>MESES AFECTADOS</div>
                <div style={{fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)'}}>
                  {selectedMonthsToClear.length} de 12 meses
                </div>
              </div>
            </div>

            {/* Actions */}
            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '16px', borderTop: '1px solid var(--border)'}}>
              <button 
                type="button"
                onClick={() => setIsClearMonthsModalOpen(false)}
                disabled={isClearing}
                style={{
                  padding: '10px 18px', borderRadius: '12px', border: '1px solid var(--border)',
                  background: 'var(--bg-input)', color: 'var(--text-secondary)',
                  fontWeight: '700', fontSize: '0.88rem', cursor: isClearing ? 'not-allowed' : 'pointer'
                }}
              >
                Cancelar
              </button>
              <button 
                type="button"
                onClick={handleConfirmClearMonths}
                disabled={selectedMonthsToClear.length === 0 || isClearing}
                style={{
                  padding: '10px 22px', borderRadius: '12px', border: 'none',
                  background: selectedMonthsToClear.length === 0 ? 'var(--border)' : 'var(--color-danger, #ef4444)',
                  color: '#ffffff', fontWeight: '700', fontSize: '0.88rem',
                  cursor: (selectedMonthsToClear.length === 0 || isClearing) ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', gap: '8px',
                  boxShadow: selectedMonthsToClear.length > 0 ? '0 4px 12px rgba(239, 68, 68, 0.3)' : 'none'
                }}
              >
                <Trash2 size={16} />
                {isClearing 
                  ? 'Borrando...' 
                  : `Vaciar ${selectedMonthsToClear.length} ${selectedMonthsToClear.length === 1 ? 'mes' : 'meses'}`
                }
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

const ChevronDownIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9"></polyline>
  </svg>
);

export default Tareasapp;
