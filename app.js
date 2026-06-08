const STORAGE_KEY = "studentTimetable";
const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const form = document.getElementById("class-form");
const timetableEl = document.getElementById("timetable");
const emptyStateEl = document.getElementById("empty-state");
const clearAllBtn = document.getElementById("clear-all");
const alarmSound = document.getElementById("alarm-sound");

let classes = loadClasses();
let triggeredReminderIds = new Set();

renderTimetable();
requestNotificationPermission();
setInterval(checkReminders, 15000);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const newClass = {
    id: crypto.randomUUID(),
    course: document.getElementById("course").value.trim(),
    day: document.getElementById("day").value,
    startTime: document.getElementById("start-time").value,
    endTime: document.getElementById("end-time").value,
    location: document.getElementById("location").value.trim(),
    reminderOffsetMin: Number(document.getElementById("reminder-offset").value),
  };

  if (!newClass.course || !newClass.startTime || !newClass.endTime) {
    return;
  }

  if (newClass.endTime <= newClass.startTime) {
    alert("End time must be after start time.");
    return;
  }

  classes.push(newClass);
  persistClasses();
  renderTimetable();
  form.reset();
  document.getElementById("day").value = "Monday";
  document.getElementById("reminder-offset").value = "15";
});

clearAllBtn.addEventListener("click", () => {
  if (!classes.length) {
    return;
  }

  if (confirm("Clear the entire timetable?")) {
    classes = [];
    triggeredReminderIds = new Set();
    persistClasses();
    renderTimetable();
  }
});

function loadClasses() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistClasses() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(classes));
}

function renderTimetable() {
  timetableEl.innerHTML = "";
  const grouped = DAYS.map((day) => ({
    day,
    classes: classes
      .filter((item) => item.day === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  }));

  const hasAnyClass = classes.length > 0;
  emptyStateEl.style.display = hasAnyClass ? "none" : "block";

  grouped.forEach(({ day, classes: dayClasses }) => {
    const card = document.createElement("article");
    card.className = "day-card";

    const title = document.createElement("h3");
    title.textContent = day;
    card.appendChild(title);

    if (!dayClasses.length) {
      const none = document.createElement("p");
      none.className = "small";
      none.textContent = "No classes";
      card.appendChild(none);
    }

    dayClasses.forEach((item) => {
      const classItem = document.createElement("div");
      classItem.className = "class-item";

      const top = document.createElement("div");
      top.className = "class-item-top";

      const courseStrong = document.createElement("strong");
      courseStrong.textContent = item.course;
      top.appendChild(courseStrong);

      const removeButton = document.createElement("button");
      removeButton.className = "remove-btn";
      removeButton.textContent = "Remove";
      removeButton.type = "button";
      removeButton.addEventListener("click", () => removeClass(item.id));
      top.appendChild(removeButton);

      classItem.appendChild(top);

      const details = document.createElement("p");
      details.className = "small";
      const locationText = item.location ? ` • ${item.location}` : "";
      details.textContent = `${item.startTime} - ${item.endTime}${locationText}`;
      classItem.appendChild(details);

      const reminder = document.createElement("p");
      reminder.className = "small";
      reminder.textContent = `Reminder: ${item.reminderOffsetMin} min before`;
      classItem.appendChild(reminder);

      card.appendChild(classItem);
    });

    timetableEl.appendChild(card);
  });
}

function removeClass(id) {
  classes = classes.filter((item) => item.id !== id);
  triggeredReminderIds.delete(id);
  persistClasses();
  renderTimetable();
}

function requestNotificationPermission() {
  if (!("Notification" in window)) {
    return;
  }

  if (Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function checkReminders() {
  const now = new Date();

  classes.forEach((item) => {
    const key = `${item.id}:${now.toDateString()}`;
    if (triggeredReminderIds.has(key)) {
      return;
    }

    const reminderTime = getReminderDate(item, now);
    const delta = reminderTime.getTime() - now.getTime();

    if (delta <= 15000 && delta >= -45000) {
      showReminder(item);
      triggeredReminderIds.add(key);
    }
  });
}

function getReminderDate(item, referenceDate) {
  const dayIndex = DAYS.indexOf(item.day);
  const currentDay = (referenceDate.getDay() + 6) % 7;
  const diff = dayIndex - currentDay;

  const base = new Date(referenceDate);
  base.setDate(referenceDate.getDate() + diff);

  const [hour, minute] = item.startTime.split(":").map(Number);
  base.setHours(hour, minute, 0, 0);
  base.setMinutes(base.getMinutes() - item.reminderOffsetMin);
  return base;
}

function showReminder(item) {
  const message = `${item.course} starts at ${item.startTime}${item.location ? ` in ${item.location}` : ""}.`;

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("Class Reminder", { body: message });
  }

  alarmSound.currentTime = 0;
  alarmSound.play().catch(() => {
    // ignored when browser blocks autoplay without user interaction
  });

  alert(`Reminder: ${message}`);
}
