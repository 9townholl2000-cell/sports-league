import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import {
  collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy,
} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { auth, db, isAdmin } from './firebase.js';

const $ = (id) => document.getElementById(id);
const form = $('team-form');
const teamsRef = collection(db, 'teams');

let teams = [];
let editId = null;
let unsubscribe = null;

const showError = (e) => { $('error').textContent = `Ошибка: ${e.message}`; };

function setEditing(team) {
  editId = team?.id ?? null;
  form.reset();
  if (team) {
    for (const key of ['name', 'city', 'coach', 'points']) form.elements[key].value = team[key];
    form.elements.name.focus();
  }
  $('form-title').textContent = team ? 'Изменение команды' : 'Добавление команды';
  $('submit').textContent = team ? 'Сохранить' : 'Добавить';
  $('cancel').hidden = !team;
}

function button(text, color, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `btn text-sm ${color}`;
  el.textContent = text;
  el.addEventListener('click', onClick);
  return el;
}

function render() {
  const needle = $('search').value.trim().toLowerCase();
  const found = teams.filter((t) => t.name.toLowerCase().includes(needle));

  $('rows').replaceChildren(...found.map((team) => {
    const row = document.createElement('tr');
    row.className = 'border-b border-slate-200';
    for (const key of ['name', 'city', 'coach', 'points']) {
      const cell = row.insertCell();
      cell.className = 'p-2';
      cell.textContent = team[key];
    }
    const actions = row.insertCell();
    actions.className = 'p-2';
    const box = document.createElement('div');
    box.className = 'flex justify-end gap-2';
    box.append(
      button('Изменить', 'bg-primary', () => setEditing(team)),
      button('Удалить', 'bg-danger', async () => {
        if (!confirm(`Удалить команду «${team.name}»?`)) return;
        if (editId === team.id) setEditing(null);
        await deleteDoc(doc(db, 'teams', team.id)).catch(showError);
      }),
    );
    actions.append(box);
    return row;
  }));

  $('empty').hidden = found.length > 0;
  $('empty').textContent = teams.length ? 'Ничего не найдено' : 'Команд пока нет';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  $('error').textContent = '';
  const data = Object.fromEntries(new FormData(form));
  const team = {
    name: data.name.trim(),
    city: data.city.trim(),
    coach: data.coach.trim(),
    points: Number(data.points),
  };
  if (!team.name || !team.city || !team.coach) {
    $('error').textContent = 'Заполните все поля';
    return;
  }
  $('submit').disabled = true;
  try {
    if (editId) await updateDoc(doc(db, 'teams', editId), team);
    else await addDoc(teamsRef, team);
    setEditing(null);
  } catch (e) {
    showError(e);
  } finally {
    $('submit').disabled = false;
  }
});

$('cancel').addEventListener('click', () => setEditing(null));
$('search').addEventListener('input', render);
$('logout').addEventListener('click', () => signOut(auth).catch(showError));

onAuthStateChanged(auth, async (user) => {
  unsubscribe?.();
  $('panel').hidden = true;
  $('status').hidden = false;
  if (!user) return location.replace('/');

  try {
    if (!(await isAdmin(user))) {
      $('status').textContent = 'Нет доступа';
      const back = document.createElement('a');
      back.href = '/';
      back.className = 'mt-4 block text-primary underline';
      back.textContent = 'На страницу входа';
      $('status').append(back);
      return;
    }
  } catch (e) {
    $('status').textContent = `Ошибка: ${e.message}`;
    return;
  }

  $('status').hidden = true;
  $('panel').hidden = false;
  unsubscribe = onSnapshot(query(teamsRef, orderBy('points', 'desc')), (snap) => {
    teams = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }, showError);
});
