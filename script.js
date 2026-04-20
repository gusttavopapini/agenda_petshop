/* =================================================================
   PetCare Agenda — script.js
   Módulos:
     1. Estado e constantes
     2. Utilitários de data/hora
     3. LocalStorage (persistência)
     4. Renderização da agenda
     5. Modal (abrir / fechar / formulário)
     6. Validação de formulário
     7. Toast de notificação
     8. Inicialização
================================================================= */

// -----------------------------------------------------------------
// 1. ESTADO E CONSTANTES
// -----------------------------------------------------------------

let currentDate = new Date();
currentDate.setHours(0, 0, 0, 0); // normalizar para meia-noite

const PERIODS = {
  morning:   { start: '08:00', end: '11:59', label: 'Manhã' },
  afternoon: { start: '12:00', end: '17:59', label: 'Tarde' },
  night:     { start: '18:00', end: '21:00', label: 'Noite' },
};

const WEEKDAYS = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
  'Quinta-feira', 'Sexta-feira', 'Sábado',
];

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// -----------------------------------------------------------------
// 2. UTILITÁRIOS DE DATA / HORA
// -----------------------------------------------------------------

/** Converte "HH:MM" em minutos totais */
function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Formata uma Date para "YYYY-MM-DD" (chave do localStorage) */
function dateToKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Texto amigável para o cabeçalho: "21 de abril de 2025" */
function formatDateFull(date) {
  return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

/** Detecta em qual período o horário se encaixa */
function getPeriod(time) {
  const t = timeToMinutes(time);
  if (t >= timeToMinutes('08:00') && t <= timeToMinutes('11:59')) return 'morning';
  if (t >= timeToMinutes('12:00') && t <= timeToMinutes('17:59')) return 'afternoon';
  if (t >= timeToMinutes('18:00') && t <= timeToMinutes('21:00')) return 'night';
  return null; // Fora das faixas válidas
}

/** Retorna true se o horário estiver dentro das faixas aceitas */
function isValidTime(time) {
  return getPeriod(time) !== null;
}

// -----------------------------------------------------------------
// 3. LOCALSTORAGE — persistência
// -----------------------------------------------------------------

const STORAGE_KEY = 'petcare_appointments';

function loadAllAppointments() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveAllAppointments(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Retorna os agendamentos de uma data específica, ordenados por horário */
function getAppointmentsByDate(dateKey) {
  const all = loadAllAppointments();
  const list = all[dateKey] || [];
  return list.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
}

/** Adiciona um novo agendamento */
function addAppointment(appointment) {
  const all = loadAllAppointments();
  if (!all[appointment.date]) all[appointment.date] = [];
  all[appointment.date].push(appointment);
  saveAllAppointments(all);
}

/** Remove um agendamento pelo id dentro de uma data */
function removeAppointment(dateKey, id) {
  const all = loadAllAppointments();
  if (!all[dateKey]) return;
  all[dateKey] = all[dateKey].filter(a => a.id !== id);
  if (all[dateKey].length === 0) delete all[dateKey];
  saveAllAppointments(all);
}

/** Verifica conflito de horário: mesma data + mesmo horário */
function hasConflict(dateKey, time) {
  const list = getAppointmentsByDate(dateKey);
  return list.some(a => a.time === time);
}

// -----------------------------------------------------------------
// 4. RENDERIZAÇÃO DA AGENDA
// -----------------------------------------------------------------

function updateDateHeader(date) {
  document.getElementById('date-weekday').textContent = WEEKDAYS[date.getDay()];
  document.getElementById('date-full').textContent    = formatDateFull(date);
}

function renderAgenda() {
  const dateKey  = dateToKey(currentDate);
  const appointments = getAppointmentsByDate(dateKey);

  // Agrupar por período
  const grouped = { morning: [], afternoon: [], night: [] };
  appointments.forEach(a => {
    const p = getPeriod(a.time);
    if (p) grouped[p].push(a);
  });

  // Renderizar cada período
  Object.keys(grouped).forEach(period => {
    const list    = document.getElementById(`list-${period}`);
    const badge   = document.getElementById(`badge-${period}`);
    const emptyEl = document.getElementById(`empty-${period}`);
    const items   = grouped[period];

    badge.textContent = items.length;
    list.innerHTML    = '';

    if (items.length === 0) {
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
      items.forEach(appt => {
        list.appendChild(buildAppointmentItem(appt, dateKey));
      });
    }
  });
}

/** Cria o elemento <li> de um agendamento */
function buildAppointmentItem(appt, dateKey) {
  const li = document.createElement('li');
  li.className = 'appointment-item';
  li.dataset.id = appt.id;

  li.innerHTML = `
    <span class="appt-time">${appt.time}</span>
    <div class="appt-info">
      <div class="appt-names">
        <span class="appt-pet">${escapeHtml(appt.pet)}</span>
        <span class="appt-separator">·</span>
        <span class="appt-tutor">${escapeHtml(appt.tutor)}</span>
      </div>
      <p class="appt-service" title="${escapeHtml(appt.service)}">${escapeHtml(appt.service)}</p>
    </div>
    <button class="appt-delete" aria-label="Remover agendamento de ${escapeHtml(appt.pet)}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
      </svg>
    </button>
  `;

  // Evento de excluir
  li.querySelector('.appt-delete').addEventListener('click', () => {
    removeAppointment(dateKey, appt.id);
    li.style.animation = 'none';
    li.style.transition = 'opacity 0.25s, transform 0.25s';
    li.style.opacity = '0';
    li.style.transform = 'translateX(-12px)';
    setTimeout(() => renderAgenda(), 250);
    showToast('Agendamento removido', 'success');
  });

  return li;
}

/** Escapa HTML para prevenir XSS */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// -----------------------------------------------------------------
// 5. MODAL
// -----------------------------------------------------------------

const overlay  = document.getElementById('modal-overlay');
const form     = document.getElementById('appointment-form');
const openBtn  = document.getElementById('open-modal-btn');
const closeBtn = document.getElementById('close-modal-btn');
const cancelBtn = document.getElementById('cancel-btn');

function openModal() {
  // Pré-preencher a data com a data atual exibida
  document.getElementById('appt-date').value = dateToKey(currentDate);

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  // Foco no primeiro campo
  setTimeout(() => {
    document.getElementById('tutor-name').focus();
  }, 50);
}

function closeModal() {
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  clearForm();
}

function clearForm() {
  form.reset();
  clearErrors();
}

// Fechar ao clicar fora do modal
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closeModal();
});

// Fechar com Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
});

openBtn.addEventListener('click',  openModal);
closeBtn.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);

// -----------------------------------------------------------------
// 6. VALIDAÇÃO E ENVIO DO FORMULÁRIO
// -----------------------------------------------------------------

const FIELDS = {
  tutor:   { input: 'tutor-name', error: 'error-tutor',   label: 'Nome do tutor' },
  pet:     { input: 'pet-name',   error: 'error-pet',     label: 'Nome do pet' },
  phone:   { input: 'phone',      error: 'error-phone',   label: 'Telefone' },
  service: { input: 'service',    error: 'error-service', label: 'Descrição do serviço' },
  date:    { input: 'appt-date',  error: 'error-date',    label: 'Data' },
  time:    { input: 'appt-time',  error: 'error-time',    label: 'Hora' },
};

function setError(fieldKey, message) {
  const { input, error } = FIELDS[fieldKey];
  const inputEl = document.getElementById(input);
  const errorEl = document.getElementById(error);
  inputEl.classList.add('invalid');
  errorEl.textContent = message;
}

function clearError(fieldKey) {
  const { input, error } = FIELDS[fieldKey];
  document.getElementById(input).classList.remove('invalid');
  document.getElementById(error).textContent = '';
}

function clearErrors() {
  Object.keys(FIELDS).forEach(clearError);
}

function validateForm(values) {
  clearErrors();
  let valid = true;

  // Campos obrigatórios genéricos
  if (!values.tutor.trim()) {
    setError('tutor', 'Informe o nome do tutor.'); valid = false;
  }
  if (!values.pet.trim()) {
    setError('pet', 'Informe o nome do pet.'); valid = false;
  }
  if (!values.phone.trim()) {
    setError('phone', 'Informe o telefone.'); valid = false;
  } else if (values.phone.replace(/\D/g, '').length < 10) {
    setError('phone', 'Telefone inválido (mín. 10 dígitos).'); valid = false;
  }
  if (!values.service.trim()) {
    setError('service', 'Informe o serviço a ser realizado.'); valid = false;
  }
  if (!values.date) {
    setError('date', 'Selecione uma data.'); valid = false;
  }
  if (!values.time) {
    setError('time', 'Informe um horário.'); valid = false;
  } else if (!isValidTime(values.time)) {
    setError('time', 'Horário fora das faixas válidas (08:00–11:59, 12:00–17:59, 18:00–21:00).'); valid = false;
  } else if (hasConflict(values.date, values.time)) {
    setError('time', 'Já existe um agendamento neste horário para esta data.'); valid = false;
  }

  return valid;
}

// Máscara de telefone
document.getElementById('phone').addEventListener('input', function () {
  let v = this.value.replace(/\D/g, '').slice(0, 11);
  if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
  else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
  else if (v.length > 0) v = `(${v}`;
  this.value = v;
});

// Limpar erro ao digitar
Object.keys(FIELDS).forEach(key => {
  document.getElementById(FIELDS[key].input).addEventListener('input', () => clearError(key));
  document.getElementById(FIELDS[key].input).addEventListener('change', () => clearError(key));
});

// Submit
form.addEventListener('submit', (e) => {
  e.preventDefault();

  const values = {
    tutor:   document.getElementById('tutor-name').value,
    pet:     document.getElementById('pet-name').value,
    phone:   document.getElementById('phone').value,
    service: document.getElementById('service').value,
    date:    document.getElementById('appt-date').value,
    time:    document.getElementById('appt-time').value,
  };

  if (!validateForm(values)) return;

  const newAppointment = {
    id:      crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36),
    tutor:   values.tutor.trim(),
    pet:     values.pet.trim(),
    phone:   values.phone.trim(),
    service: values.service.trim(),
    date:    values.date,
    time:    values.time,
  };

  addAppointment(newAppointment);

  // Se a data do agendamento for a data atual exibida, re-renderizar
  if (values.date === dateToKey(currentDate)) {
    renderAgenda();
  }

  closeModal();
  showToast(`✅ ${newAppointment.pet} agendado às ${newAppointment.time}`, 'success');
});

// -----------------------------------------------------------------
// 7. TOAST
// -----------------------------------------------------------------

let toastTimeout;

function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// -----------------------------------------------------------------
// 8. NAVEGAÇÃO DE DATAS
// -----------------------------------------------------------------

function navigateDate(days) {
  currentDate.setDate(currentDate.getDate() + days);
  updateDateHeader(currentDate);
  renderAgenda();
}

document.getElementById('prev-date').addEventListener('click', () => navigateDate(-1));
document.getElementById('next-date').addEventListener('click', () => navigateDate(1));

// -----------------------------------------------------------------
// 9. INICIALIZAÇÃO
// -----------------------------------------------------------------

(function init() {
  updateDateHeader(currentDate);
  renderAgenda();
})();
