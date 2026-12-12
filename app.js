/* =========================================================
   DALZON SHULE
   APP.JS — VERSION CORRIGÉE
   Compatible avec l'index.html actuel
   ========================================================= */

"use strict";

/* =========================================================
   ÉTAT
   ========================================================= */

const state = {
  schools: [],
  profiles: [],
  classes: [],
  students: [],
  teachers: [],
  subjects: [],
  courses: [],
  grades: [],
  attendance: [],
  documents: [],
  events: [],
  payments: [],
  bulletin_class_subjects: [],
  bulletin_school_settings: [],
  bulletin_student_assessments: [],
  national_program_subjects: [],
  teacher_class_subjects: [],
  school_years: [],
  student_guardians: [],
  school_fee_types: [],
  student_fee_charges: [],
  school_expenses: [],
  school_notifications: [],
  school_notification_reads: [],
  school_announcements: [],
  school_announcement_reads: [],
  school_timetable: [],
  student_enrollment_history: [],
  dalzon_audit_logs: []
};

let currentUser = null;
let currentProfile = null;
let currentRoute = "dashboard";
let initialized = false;

/* =========================================================
   SUPABASE
   ========================================================= */

function getSupabase() {
  if (!window.DALZON_SUPABASE) {
    throw new Error(
      "Supabase n'est pas initialisé. Vérifie index.html."
    );
  }

  return window.DALZON_SUPABASE;
}

/* =========================================================
   UTILITAIRES
   ========================================================= */

function getElement(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function initialsFromName(name) {
  if (!name) return "DS";

  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "DS";

  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }

  return (
    parts[0].charAt(0) +
    parts[parts.length - 1].charAt(0)
  ).toUpperCase();
}

function normalizeRole(role) {
  const value = String(role || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");

  const aliases = {
    secretary: "secretariat",
    secretaire: "secretariat",
    secretariat: "secretariat",
    finance: "gestion",
    comptabilite: "gestion",
    accountant: "gestion",
    accounting: "gestion",
    principal: "direction",
    headmaster: "direction"
  };

  return aliases[value] || value;
}

function getRole() {
  return normalizeRole(
    currentProfile?.role ||
    currentUser?.role ||
    ""
  );
}

function getCurrentSchoolId() {
  return (
    currentProfile?.school_id ||
    currentUser?.schoolId ||
    null
  );
}

/* =========================================================
   RÔLES
   ========================================================= */

function isAdmin() {
  return getRole() === "admin";
}

function isDirection() {
  return getRole() === "direction";
}

function isSecretariat() {
  return getRole() === "secretariat";
}

function isTeacher() {
  return getRole() === "teacher";
}

function isStudent() {
  return getRole() === "student";
}

function isParent() {
  return getRole() === "parent";
}

function isGestion() {
  return getRole() === "gestion";
}

function canManageStudents() {
  return (
    isAdmin() ||
    isDirection() ||
    isSecretariat()
  );
}

function canDeleteStudents() {
  return (
    isAdmin() ||
    isDirection()
  );
}

/* =========================================================
   PERMISSIONS DES PAGES
   ========================================================= */

function hasPermission(route) {
  if (isAdmin()) {
    return true;
  }

  const permissions = {
    dashboard: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent",
      "gestion"
    ],

    grades: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    bulletins: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    users: [],

    courses: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    attendance: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    documents: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    calendar: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent"
    ],

    students: [
      "direction",
      "secretariat",
      "teacher"
    ],

    teachers: [
      "direction",
      "secretariat"
    ],

    classes: [
      "direction",
      "secretariat",
      "teacher"
    ],

    subjects: [
      "direction",
      "secretariat",
      "teacher"
    ],

    payments: [
      "direction",
      "secretariat",
      "gestion",
      "student",
      "parent"
    ],

    finance: ["direction", "gestion"],

    profile: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent",
      "gestion"
    ],
    "school-settings": ["direction"],
    announcements: ["admin","direction","secretariat","teacher","student","parent","gestion"],
    notifications: ["admin","direction","secretariat","teacher","student","parent","gestion"]
  };

  return (
    permissions[route] || []
  ).includes(getRole());
}

/* =========================================================
   CHARGEMENT UTILISATEUR
   ========================================================= */

async function loadCurrentUser() {
  if (
    !window.DALZON_AUTH ||
    typeof window.DALZON_AUTH
      .getAuthenticatedUserAsync !== "function"
  ) {
    throw new Error(
      "DALZON_AUTH n'est pas disponible."
    );
  }

  const result =
    await window.DALZON_AUTH
      .getAuthenticatedUserAsync();

  if (!result) {
    currentUser = null;
    currentProfile = null;
    return null;
  }

  currentUser =
    result.user || result;

  currentProfile =
    result.profile ||
    result.user?.profile ||
    null;

  return result;
}

/* =========================================================
   CHARGEMENT DES DONNÉES
   ========================================================= */

async function loadTable(tableName) {
  const supabase = getSupabase();
  const pageSize = 1000;
  const allRows = [];

  try {
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .range(from, from + pageSize - 1);

      if (error) throw error;

      const page = data || [];
      allRows.push(...page);

      if (page.length < pageSize) break;
    }

    return allRows;
  } catch (error) {
    console.error(`Erreur chargement paginé ${tableName}:`, error);
    return [];
  }
}

async function loadData() {
  const tables = [
    "schools",
    "profiles",
    "classes",
    "students",
    "teachers",
    "subjects",
    "courses",
    "grades",
    "attendance",
    "documents",
    "events",
    "payments",
    "bulletin_class_subjects",
    "bulletin_school_settings",
    "bulletin_student_assessments",
    "national_program_subjects",
    "teacher_class_subjects",
    "school_years",
    "student_guardians",
    "school_fee_types",
    "student_fee_charges",
    "school_expenses",
    "school_notifications",
    "school_notification_reads",
    "school_announcements",
    "school_announcement_reads",
    "school_timetable",
    "student_enrollment_history"
  ];

  const results =
    await Promise.all(
      tables.map(loadTable)
    );

  tables.forEach(
    (table, index) => {
      state[table] =
        results[index] || [];
    }
  );

  applySchoolBranding();

  console.log(
    "DALZON SHULE : données chargées",
    state
  );
}

/* =========================================================
   FILTRAGE ÉCOLE
   ========================================================= */

function filterBySchool(rows) {
  const schoolId =
    getCurrentSchoolId();

  if (!schoolId) {
    return rows || [];
  }

  return (rows || []).filter(
    row =>
      !row.school_id ||
      row.school_id === schoolId
  );
}

/* =========================================================
   TOPBAR
   ========================================================= */

function updateTopUser() {
  const nameElement =
    getElement("top-user-name");

  const roleElement =
    getElement("top-user-role");

  const avatarElement =
    getElement("top-avatar");

  if (!currentUser) {
    return;
  }

  const name =
    currentUser.name ||
    currentUser.fullName ||
    [
      currentUser.firstName,
      currentUser.lastName
    ]
      .filter(Boolean)
      .join(" ") ||
    currentUser.email ||
    "Utilisateur";

  if (nameElement) {
    nameElement.textContent = name;
  }

  if (roleElement) {
    roleElement.textContent =
      currentUser.roleLabel ||
      currentUser.role ||
      "Utilisateur";
  }

  if (avatarElement) {
    avatarElement.textContent =
      currentUser.initials ||
      initialsFromName(name);
  }
}

/* =========================================================
   STRUCTURE DE PAGE
   ========================================================= */

function pageHeader(
  title,
  description = "",
  actionHTML = ""
) {
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">
          ${escapeHTML(title)}
        </h1>

        ${
          description
            ? `
              <p class="page-description">
                ${escapeHTML(description)}
              </p>
            `
            : ""
        }
      </div>

      ${
        actionHTML
          ? `
            <div>
              ${actionHTML}
            </div>
          `
          : ""
      }
    </div>
  `;
}

function emptyState(
  icon,
  title,
  description
) {
  return `
    <div class="empty-state">
      <i class="${escapeHTML(icon)}"></i>

      <div class="empty-state-title">
        ${escapeHTML(title)}
      </div>

      <div>
        ${escapeHTML(description)}
      </div>
    </div>
  `;
}

function setContent(html) {
  const container =
    getElement("app-content");

  if (!container) {
    console.error(
      "DALZON SHULE : #app-content introuvable."
    );

    return;
  }

  container.innerHTML = html;
}

/* =========================================================
   NAVIGATION
   ========================================================= */

function updatePageTitle(title) {
  const element =
    getElement("topbar-title");

  if (element) {
    element.textContent =
      title;
  }
}

function updateNavigation(route) {
  document.querySelectorAll("[data-route]").forEach(button => {
    const active = button.dataset.route === route;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
}

function applyRoutePermissions() {
  document
    .querySelectorAll("[data-route]")
    .forEach(button => {
      const route =
        button.dataset.route;

      button.style.display =
        hasPermission(route)
          ? ""
          : "none";
    });
}

function navigate(route) {
  if (!route) {
    route = "dashboard";
  }

  if (!hasPermission(route)) {
    route = "dashboard";
  }

  currentRoute = route;

  updateNavigation(route);

  const titles = {
    dashboard: "Tableau de bord",
    grades: "Notes",
    bulletins: "Bulletins",
    users: "Comptes utilisateurs",
    courses: "Cours",
    attendance: "Présences",
    documents: "Documents",
    calendar: "Calendrier",
    students: "Élèves",
    teachers: "Enseignants",
    classes: "Classes",
    subjects: "Matières",
    payments: "Paiements",
    finance: "Gestion financière",
    profile: "Mon profil",
    "school-settings": "Mon établissement",
    announcements: "Annonces",
    notifications: "Notifications"
  };

  updatePageTitle(
    titles[route] ||
    "DALZON SHULE"
  );

  switch (route) {
    case "dashboard":
      renderDashboard();
      break;

    case "grades":
      renderGrades();
      break;

    case "bulletins":
      renderBulletins();
      break;

    case "users":
      renderUsers();
      break;

    case "courses":
      renderCourses();
      break;

    case "attendance":
      renderAttendance();
      break;

    case "documents":
      renderDocuments();
      break;

    case "calendar":
      renderCalendar();
      break;

    case "students":
      renderStudents();
      break;

    case "teachers":
      renderTeachers();
      break;

    case "classes":
      renderClasses();
      break;

    case "subjects":
      renderSubjects();
      break;

    case "payments":
      renderPayments();
      break;

    case "finance":
      renderFinance();
      break;

    case "profile":
      renderProfile();
      break;

    case "school-settings":
      renderSchoolSettings();
      break;
    case "announcements":
      renderAnnouncements();
      break;

    case "notifications":
      renderNotifications();
      break;

    default:
      renderDashboard();
  }

  if (
    window.innerWidth <= 900
  ) {
    const sidebar =
      getElement("sidebar");

    if (sidebar) sidebar.classList.remove("open");
    getElement("sidebar-backdrop")?.classList.remove("open");
    getElement("mobile-menu")?.setAttribute("aria-expanded", "false");
  }
}

/* =========================================================
   DASHBOARD
   ========================================================= */

function renderDashboard() {
  const personalView = isStudent() || isParent();
  const students = personalView
    ? getVisibleStudents()
    : filterBySchool(state.students);

  const teachers = personalView
    ? []
    : filterBySchool(state.teachers);

  const personalClassIds = new Set(students.map(student => String(student.class_id || "")));
  const classes = personalView
    ? filterBySchool(state.classes).filter(cls => personalClassIds.has(String(cls.id)))
    : filterBySchool(state.classes);

  const subjects = personalView
    ? filterBySchool(state.subjects).filter(subject =>
        getVisibleGrades().some(grade => String(grade.subject_id) === String(subject.id))
      )
    : filterBySchool(state.subjects);

  const name =
    currentUser?.firstName ||
    currentUser?.name ||
    "Utilisateur";

  const recentStudents =
    students.slice(0, 5);

  setContent(`
    ${pageHeader(
      "Tableau de bord",
      "Vue générale de votre établissement scolaire."
    )}

    <div class="cards-grid">

      <button type="button" class="card stat-card stat-card-button" data-dashboard-route="students" aria-label="Ouvrir students">
        <div class="stat-icon">
          <i class="fa-solid fa-users"></i>
        </div>

        <div class="stat-value">
          ${students.length}
        </div>

        <div class="stat-label">
          Élèves
        </div>
      </button>

      <button type="button" class="card stat-card stat-card-button" data-dashboard-route="teachers" aria-label="Ouvrir teachers">
        <div class="stat-icon">
          <i class="fa-solid fa-chalkboard-user"></i>
        </div>

        <div class="stat-value">
          ${teachers.length}
        </div>

        <div class="stat-label">
          Enseignants
        </div>
      </button>

      <button type="button" class="card stat-card stat-card-button" data-dashboard-route="classes" aria-label="Ouvrir classes">
        <div class="stat-icon">
          <i class="fa-solid fa-school"></i>
        </div>

        <div class="stat-value">
          ${classes.length}
        </div>

        <div class="stat-label">
          Classes
        </div>
      </button>

      <button type="button" class="card stat-card stat-card-button" data-dashboard-route="subjects" aria-label="Ouvrir subjects">
        <div class="stat-icon">
          <i class="fa-solid fa-book"></i>
        </div>

        <div class="stat-value">
          ${subjects.length}
        </div>

        <div class="stat-label">
          Matières
        </div>
      </button>

    </div>

    <div style="height:20px"></div>

    <div class="card">

      <h2 style="
        font-family:'Space Grotesk',sans-serif;
        font-size:19px;
        margin-bottom:7px;
      ">
        Bonjour ${escapeHTML(name)}
      </h2>

      <p style="
        color:var(--muted);
        font-size:13px;
        line-height:1.6;
      ">
        Bienvenue dans DALZON SHULE,
        votre plateforme de gestion scolaire.
      </p>

    </div>

    <div style="height:20px"></div>

    <div class="card">

      <div style="
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:15px;
        margin-bottom:18px;
      ">

        <div>
          <h2 style="
            font-family:'Space Grotesk',sans-serif;
            font-size:18px;
          ">
            Élèves récents
          </h2>

          <p style="
            color:var(--muted);
            font-size:12px;
            margin-top:4px;
          ">
            Derniers élèves enregistrés
          </p>
        </div>

        ${
          hasPermission("students")
            ? `
              <button
                class="btn"
                data-dashboard-route="students"
              >
                <i class="fa-solid fa-users"></i>
                Voir les élèves
              </button>
            `
            : ""
        }

      </div>

      ${
        recentStudents.length
          ? `
            <div class="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Matricule</th>
                    <th>Classe</th>
                  </tr>
                </thead>

                <tbody>

                  ${recentStudents
                    .map(student => `
                      <tr>
                        <td>
                          ${escapeHTML(
                            [
                              student.first_name,
                              student.last_name
                            ]
                              .filter(Boolean)
                              .join(" ") ||
                            student.name ||
                            "—"
                          )}
                        </td>

                        <td>
                          ${escapeHTML(
                            student.matricule ||
                            "—"
                          )}
                        </td>

                        <td>
                          ${escapeHTML(
                            student.class_name ||
                            student.class_id ||
                            "—"
                          )}
                        </td>
                      </tr>
                    `)
                    .join("")}

                </tbody>
              </table>
            </div>
          `
          : emptyState(
              "fa-solid fa-users",
              "Aucun élève",
              "Aucun élève n'est encore disponible."
            )
      }

    </div>
  `);

  document.querySelectorAll("[data-dashboard-route]").forEach(button => {
    const route = button.dataset.dashboardRoute;
    if (!hasPermission(route)) {
      button.disabled = true;
      button.setAttribute("aria-disabled", "true");
      button.classList.add("stat-card-disabled");
      return;
    }
    button.addEventListener("click", () => navigate(route));
  });
}

/* =========================================================
   ÉLÈVES
   ========================================================= */

function renderStudents() {
  const students =
    filterBySchool(
      state.students
    );

  const canManage =
    canManageStudents();

  setContent(`
    ${pageHeader(
      "Élèves",
      "Gestion des élèves de l'établissement.",
      canManage
        ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${(isAdmin() || isDirection()) ? '<button class="btn btn-secondary" type="button" id="export-school-data"><i class="fa-solid fa-download"></i> Exporter les données de l’école</button>' : ""}
            <button class="btn btn-secondary" type="button" id="export-student-dossiers"><i class="fa-solid fa-file-pdf"></i> Dossiers PDF</button>
            <button class="btn btn-primary" id="add-student-button"><i class="fa-solid fa-user-plus"></i> Ajouter un élève</button>
          </div>
        `
        : ""
    )}

    <div class="card">

      <div style="
        display:flex;
        gap:12px;
        margin-bottom:18px;
      ">

        <input
          id="student-search"
          class="app-input"
          type="search"
          placeholder="Rechercher un élève..."
        >

      </div>

      <div id="students-list"></div>

    </div>

    ${
      canManage
        ? `
          <div
            id="student-form-container"
            style="margin-top:20px;"
          ></div>
        `
        : ""
    }
  `);

  renderStudentList(
    students
  );

  const search =
    getElement("student-search");

  if (search) {
    search.addEventListener(
      "input",
      () => {
        const query =
          search.value
            .trim()
            .toLowerCase();

        const filtered =
          students.filter(student => {
            const text = [
              student.first_name,
              student.last_name,
              student.name,
              student.matricule,
              student.email,
              student.phone
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();

            return text.includes(query);
          });

        renderStudentList(
          filtered
        );
      }
    );
  }

  const addButton =
    getElement(
      "add-student-button"
    );

  if (addButton) addButton.addEventListener("click", () => renderStudentForm());
  getElement("export-school-data")?.addEventListener("click", exportSchoolData);
  getElement("export-student-dossiers")?.addEventListener("click", printAllStudentDossiers);
}

function renderStudentList(
  students
) {
  const container =
    getElement("students-list");

  if (!container) return;

  if (!students.length) {
    container.innerHTML =
      emptyState(
        "fa-solid fa-users",
        "Aucun élève trouvé",
        "La liste des élèves est actuellement vide."
      );

    return;
  }

  container.innerHTML = `
    <div class="table-container">

      <table>

        <thead>
          <tr>
            <th>Nom</th>
            <th>Matricule</th>
            <th>Email</th>
            <th>Téléphone</th>
            ${
              (canManageStudents() || isStudent() || isParent())
                ? "<th>Actions</th>"
                : ""
            }
          </tr>
        </thead>

        <tbody>

          ${students
            .map(student => `
              <tr>

                <td>
                  <strong>
                    ${escapeHTML(
                      [
                        student.first_name,
                        student.last_name
                      ]
                        .filter(Boolean)
                        .join(" ") ||
                      student.name ||
                      "—"
                    )}
                  </strong>
                </td>

                <td>
                  ${escapeHTML(
                    student.matricule ||
                    "—"
                  )}
                </td>

                <td>
                  ${escapeHTML(
                    student.email ||
                    "—"
                  )}
                </td>

                <td>
                  ${escapeHTML(
                    student.phone ||
                    "—"
                  )}
                </td>

                ${
                  (canManageStudents() || isStudent() || isParent())
                    ? `
                      <td>

                        <div style="
                          display:flex;
                          gap:7px;
                        ">

                          <button class="btn" type="button" data-student-card="${escapeHTML(student.id)}" title="Carte d'élève"><i class="fa-solid fa-id-card"></i></button>
                          <button class="btn" type="button" data-student-export="${escapeHTML(student.id)}" title="Télécharger le dossier"><i class="fa-solid fa-download"></i></button>
                          ${canManageStudents() ? `<button
                            class="btn"
                            data-edit-student="${escapeHTML(
                              student.id
                            )}"
                            title="Modifier"
                          >
                            <i class="fa-solid fa-pen"></i>
                          </button>` : ""}

                          ${
                            canDeleteStudents()
                              ? `
                                <button
                                  class="btn btn-danger"
                                  data-delete-student="${escapeHTML(
                                    student.id
                                  )}"
                                  title="Supprimer"
                                >
                                  <i class="fa-solid fa-trash"></i>
                                </button>
                              `
                              : ""
                          }

                        </div>

                      </td>
                    `
                    : ""
                }

              </tr>
            `)
            .join("")}

        </tbody>

      </table>

    </div>
  `;

  container.querySelectorAll("[data-student-card]").forEach(button => {
    button.addEventListener("click", () => printStudentCard(button.dataset.studentCard));
  });
  container.querySelectorAll("[data-student-export]").forEach(button => {
    button.addEventListener("click", () => exportStudentRecord(button.dataset.studentExport));
  });

  container
    .querySelectorAll(
      "[data-edit-student]"
    )
    .forEach(button => {
      button.addEventListener(
        "click",
        () => {
          const student =
            state.students.find(
              item =>
                String(item.id) ===
                String(
                  button.dataset
                    .editStudent
                )
            );

          if (student) {
            renderStudentForm(
              student
            );
          }
        }
      );
    });

  container
    .querySelectorAll(
      "[data-delete-student]"
    )
    .forEach(button => {
      button.addEventListener(
        "click",
        async () => {
          await deleteStudent(
            button.dataset
              .deleteStudent
          );
        }
      );
    });
}

/* =========================================================
   FORMULAIRE ÉLÈVE
   ========================================================= */

function renderStudentForm(
  student = null
) {
  const container =
    getElement(
      "student-form-container"
    );

  if (!container) return;

  const editing =
    Boolean(student);

  container.innerHTML = `
    <div class="card">

      <div class="modal-header">

        <div class="modal-title">
          ${
            editing
              ? "Modifier l'élève"
              : "Ajouter un élève"
          }
        </div>

        <button
          class="modal-close"
          id="close-student-form"
          type="button"
        >
          <i class="fa-solid fa-xmark"></i>
        </button>

      </div>

      <form id="student-form">

        <div class="form-grid">

          <div>
            <label class="form-label">
              Prénom
            </label>

            <input
              class="app-input"
              name="first_name"
              value="${escapeHTML(
                student?.first_name || ""
              )}"
              required
            >
          </div>

          <div>
            <label class="form-label">
              Nom
            </label>

            <input
              class="app-input"
              name="last_name"
              value="${escapeHTML(
                student?.last_name || ""
              )}"
              required
            >
          </div>

          <div>
            <label class="form-label">
              Matricule
            </label>

            <input
              class="app-input"
              name="matricule"
              value="${escapeHTML(
                student?.matricule || ""
              )}"
            >
          </div>

          <div>
            <label class="form-label">
              Email
            </label>

            <input
              class="app-input"
              type="email"
              name="email"
              value="${escapeHTML(
                student?.email || ""
              )}"
            >
          </div>

          <div>
            <label class="form-label">
              Téléphone
            </label>

            <input
              class="app-input"
              name="phone"
              value="${escapeHTML(
                student?.phone || ""
              )}"
            >
          </div>

          <div>
            <label class="form-label">
              Classe
            </label>

            <select
              class="app-select"
              name="class_id"
            >
              <option value="">
                Sélectionner une classe
              </option>

              ${
                filterBySchool(
                  state.classes
                )
                  .map(cls => `
                    <option
                      value="${escapeHTML(
                        cls.id
                      )}"
                      ${
                        String(
                          student?.class_id ||
                          ""
                        ) ===
                        String(cls.id)
                          ? "selected"
                          : ""
                      }
                    >
                      ${escapeHTML(
                        cls.name ||
                        cls.class_name ||
                        "Classe"
                      )}
                    </option>
                  `)
                  .join("")
              }

            </select>
          </div>

          <div>
            <label class="form-label">Sexe</label>
            <select class="app-select" name="gender">
              <option value="">Sélectionner</option>
              <option value="M" ${student?.gender === "M" ? "selected" : ""}>Masculin</option>
              <option value="F" ${student?.gender === "F" ? "selected" : ""}>Féminin</option>
            </select>
          </div>
          <div><label class="form-label">Date de naissance</label><input class="app-input" type="date" name="birth_date" value="${escapeHTML(student?.birth_date || "")}"></div>
          <div><label class="form-label">Lieu de naissance</label><input class="app-input" name="birth_place" value="${escapeHTML(student?.birth_place || "")}"></div>
          <div><label class="form-label">Numéro permanent</label><input class="app-input" name="permanent_number" value="${escapeHTML(student?.permanent_number || "")}"></div>
          <div class="full">
            <label class="form-label">
              Adresse
            </label>

            <textarea
              class="app-textarea"
              name="address"
            >${escapeHTML(
              student?.address || ""
            )}</textarea>

          </div>

        </div>

        <div style="
          display:flex;
          justify-content:flex-end;
          gap:10px;
          margin-top:18px;
        ">

          <button
            type="button"
            class="btn"
            id="cancel-student-form"
          >
            Annuler
          </button>

          <button
            type="submit"
            class="btn btn-primary"
          >
            <i class="fa-solid fa-check"></i>
            ${
              editing
                ? "Enregistrer"
                : "Ajouter"
            }
          </button>

        </div>

        <div
          id="student-form-error"
          style="
            display:none;
            margin-top:15px;
            padding:12px;
            border-radius:10px;
            background:rgba(255,93,115,.08);
            color:#ff91a0;
            font-size:13px;
          "
        ></div>

      </form>

    </div>
  `;

  const closeButtons = [
    getElement(
      "close-student-form"
    ),
    getElement(
      "cancel-student-form"
    )
  ];

  closeButtons.forEach(
    button => {
      if (button) {
        button.addEventListener(
          "click",
          () => {
            container.innerHTML = "";
          }
        );
      }
    }
  );

  const form =
    getElement("student-form");

  if (form) {
    form.addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        await saveStudent(
          form,
          student
        );
      }
    );
  }
}

/* =========================================================
   AJOUT / MODIFICATION ÉLÈVE
   ========================================================= */

async function saveStudent(
  form,
  existingStudent
) {
  const supabase =
    getSupabase();

  const formData =
    new FormData(form);

  const payload = {
    first_name:
      formData.get("first_name")
        ?.toString()
        .trim() || null,

    last_name:
      formData.get("last_name")
        ?.toString()
        .trim() || null,

    matricule:
      formData.get("matricule")
        ?.toString()
        .trim() || null,

    email:
      formData.get("email")
        ?.toString()
        .trim() || null,

    phone:
      formData.get("phone")
        ?.toString()
        .trim() || null,

    class_id:
      formData.get("class_id") ||
      null,

    address: formData.get("address")?.toString().trim() || null,
    gender: formData.get("gender")?.toString() || null,
    birth_date: formData.get("birth_date")?.toString() || null,
    birth_place: formData.get("birth_place")?.toString().trim() || null,
    permanent_number: formData.get("permanent_number")?.toString().trim() || null
  };

  const schoolId =
    getCurrentSchoolId();

  if (schoolId) {
    payload.school_id =
      schoolId;
  }

  const errorBox =
    getElement(
      "student-form-error"
    );

  try {
    let result;

    if (existingStudent) {
      result =
        await supabase
          .from("students")
          .update(payload)
          .eq(
            "id",
            existingStudent.id
          );
    } else {
      result =
        await supabase
          .from("students")
          .insert(payload);
    }

    if (result.error) {
      throw result.error;
    }

    await loadData();

    renderStudents();

  } catch (error) {
    console.error(
      "Erreur sauvegarde élève:",
      error
    );

    if (errorBox) {
      errorBox.textContent =
        error.message ||
        "Impossible d'enregistrer l'élève.";

      errorBox.style.display =
        "block";
    }
  }
}

/* =========================================================
   SUPPRESSION ÉLÈVE
   ========================================================= */

async function deleteStudent(
  studentId
) {
  if (!canDeleteStudents()) {
    return;
  }

  const confirmed =
    window.confirm(
      "Voulez-vous vraiment supprimer cet élève ?"
    );

  if (!confirmed) {
    return;
  }

  try {
    const supabase =
      getSupabase();

    const { error } =
      await supabase
        .from("students")
        .delete()
        .eq("id", studentId);

    if (error) {
      throw error;
    }

    await loadData();

    renderStudents();

  } catch (error) {
    console.error(
      "Erreur suppression élève:",
      error
    );

    window.alert(
      error.message ||
      "Impossible de supprimer cet élève."
    );
  }
}


/* =========================================================
   DOSSIERS, DOCUMENTS ET IDENTITÉ DE L'ÉTABLISSEMENT
   ========================================================= */

function getSchoolBranding(schoolIdOverride = null) {
  const schoolId = schoolIdOverride || getCurrentSchoolId();
  const school = state.schools.find(item => String(item.id) === String(schoolId)) || {};
  return {
    id: school.id || schoolId,
    name: school.name || school.school_name || "Établissement scolaire",
    logo: school.logo_url || school.logo || "",
    officialSeal: school.official_seal_url || school.seal_url || "",
    studiesSeal: school.studies_seal_url || "",
    financeSeal: school.finance_seal_url || "",
    officialSealManager: school.official_seal_manager || "",
    studiesSealManager: school.studies_seal_manager || "",
    financeSealManager: school.finance_seal_manager || "",
    address: school.address || "",
    city: school.city || "",
    province: school.province_educationnelle || school.province || "",
    phone: school.phone || "",
    email: school.email || "",
    schoolCode: school.school_code || "",
    primaryColor: school.primary_color || "#2589ff",
    secondaryColor: school.secondary_color || "#24d18b",
    academicYear: school.current_academic_year || getCurrentAcademicYear()
  };
}

function applySchoolBranding() {
  const school = getSchoolBranding();
  if (!school.id) return;
  const name = school.name || "Établissement scolaire";
  document.title = name + " — Gestion scolaire";
  document.querySelectorAll(".login-title, .sidebar-brand-title").forEach(node => { node.textContent = name; });
  document.querySelectorAll(".login-logo, .sidebar-brand img").forEach(img => {
    if (school.logo) { img.src = school.logo; img.alt = "Logo " + name; }
  });
  const subtitle = document.querySelector(".sidebar-brand-subtitle");
  if (subtitle) subtitle.textContent = [school.city, school.province].filter(Boolean).join(" · ") || "Gestion scolaire";
  const validColor = value => /^#[0-9a-f]{6}$/i.test(String(value || "")) ? value : null;
  const primary = validColor(school.primaryColor);
  const secondary = validColor(school.secondaryColor);
  if (primary) {
    document.documentElement.style.setProperty("--blue", primary);
    document.documentElement.style.setProperty("--blue-soft", primary + "22");
  }
  if (secondary) document.documentElement.style.setProperty("--green", secondary);
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(link => { if (school.logo) link.href = school.logo; });
}

function downloadJson(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {type:"application/json;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return Array.isArray(value) ? value.join(", ") : JSON.stringify(value);
  return String(value);
}

function exportSchoolData() {
  if (!(isAdmin() || isDirection())) {
    window.alert("L'export complet est réservé à la direction.");
    return;
  }
  const schoolId = String(getCurrentSchoolId() || "");
  const school = getSchoolBranding();
  if (!schoolId) { window.alert("Aucun établissement n'est associé à ce compte."); return; }

  // Les lignes sont d'abord isolées par établissement; les lignes liées sans school_id
  // ne sont retenues que si leur clé étrangère appartient déjà à cet établissement.
  const direct = rows => (rows || []).filter(row => String(row.school_id || "") === schoolId);
  const classes = direct(state.classes);
  const students = direct(state.students);
  const teachers = direct(state.teachers);
  const subjects = direct(state.subjects);
  const classIds = new Set(classes.map(x => String(x.id)));
  const studentIds = new Set(students.map(x => String(x.id)));
  const teacherIds = new Set(teachers.map(x => String(x.id)));
  const subjectIds = new Set(subjects.map(x => String(x.id)));
  const announcementIds = new Set(direct(state.school_announcements).map(x => String(x.id)));
  const notificationIds = new Set(direct(state.school_notifications).map(x => String(x.id)));
  const related = (rows, keys) => (rows || []).filter(row => {
    if (row.school_id) return String(row.school_id) === schoolId;
    return keys.some(key => row[key] != null && (
      (key.includes("student") && studentIds.has(String(row[key]))) ||
      (key.includes("class") && classIds.has(String(row[key]))) ||
      (key.includes("teacher") && teacherIds.has(String(row[key]))) ||
      (key.includes("subject") && subjectIds.has(String(row[key]))) ||
      (key.includes("announcement") && announcementIds.has(String(row[key]))) ||
      (key.includes("notification") && notificationIds.has(String(row[key])))
    ));
  });

  const datasets = [
    ["Élèves", students, ["matricule","first_name","last_name","name","class_id","sex","gender","birth_date","phone","address","created_at"]],
    ["Classes", classes, ["name","class_name","level","section","option","academic_year"]],
    ["Enseignants", teachers, ["matricule","first_name","last_name","name","phone","email","specialty","created_at"]],
    ["Matières", subjects, ["name","subject_name","code","coefficient","class_id"]],
    ["Cours et attributions", related(state.courses,["class_id","teacher_id","subject_id"]), ["name","title","class_id","teacher_id","subject_id","created_at"]],
    ["Attributions enseignants-classes-matières", related(state.teacher_class_subjects,["class_id","teacher_id","subject_id"]), ["class_id","teacher_id","subject_id"]],
    ["Notes et évaluations", related(state.grades,["student_id","class_id","subject_id"]), ["student_id","class_id","subject_id","score","note","max_score","coefficient","date","created_at"]],
    ["Présences et absences", related(state.attendance,["student_id","class_id"]), ["student_id","class_id","date","status","statut","note","observation","created_at"]],
    ["Paiements et reçus", related(state.payments,["student_id","class_id"]), ["student_id","receipt_number","fee_label","amount","currency","payment_method","paid_at","created_at"]],
    ["Frais scolaires", direct(state.school_fee_types), ["name","default_amount","currency","frequency","academic_year","is_active"]],
    ["Dettes et frais imputés", direct(state.student_fee_charges), ["student_id","fee_type_id","amount","currency","status","due_date","created_at"]],
    ["Dépenses", direct(state.school_expenses), ["category","description","amount","currency","payment_method","expense_date","reference"]],
    ["Documents", related(state.documents,["student_id","class_id"]), ["title","name","document_type","file_url","student_id","class_id","created_at"]],
    ["Années scolaires", direct(state.school_years), ["name","academic_year","start_date","end_date","is_current"]],
    ["Comptes et profils de l’établissement", direct(state.profiles), ["full_name","name","email","role","phone","created_at"]],
    ["Calendrier et événements", direct(state.events), ["title","description","event_date","start_at","end_at","location","created_at"]],
    ["Emplois du temps", related(state.school_timetable,["class_id","teacher_id","subject_id"]), ["class_id","teacher_id","subject_id","day","weekday","start_time","end_time","room"]],
    ["Annonces", direct(state.school_announcements), ["title","body","audience","class_id","publish_at","expires_at","is_published","created_at"]],
    ["Lectures des annonces", related(state.school_announcement_reads,["announcement_id"]), ["announcement_id","user_id","read_at"]],
    ["Notifications", direct(state.school_notifications), ["title","body","target_role","recipient_user_id","notification_type","created_at"]],
    ["Lectures des notifications", related(state.school_notification_reads,["notification_id"]), ["notification_id","user_id","read_at"]],
    ["Bulletins — matières par classe", direct(state.bulletin_class_subjects), ["class_id","subject_id","max_score","coefficient","created_at"]],
    ["Bulletins — paramètres", direct(state.bulletin_school_settings), ["academic_year","term","settings","created_at"]],
    ["Bulletins — évaluations", related(state.bulletin_student_assessments,["student_id","class_id","subject_id"]), ["student_id","class_id","subject_id","assessment_type","score","max_score","date"]],
    ["Programme national", direct(state.national_program_subjects), ["class_name","section","option","subject_name","domain","sub_domain","max_score"]],
    ["Historique des inscriptions", related(state.student_enrollment_history,["student_id","class_id"]), ["student_id","class_id","academic_year","status","start_date","end_date"]],
    ["Responsables des élèves", related(state.student_guardians,["student_id"]), ["student_id","name","relationship","phone","email","address"]]
  ];

  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo de l’établissement" style="width:82px;height:82px;object-fit:contain;background:#fff;padding:5px;border-radius:8px">' : "";
  const header = '<div style="display:flex;align-items:center;gap:16px;border-bottom:3px solid #173b63;padding-bottom:14px;margin-bottom:18px">' + logo + '<div><h1 style="font-size:20pt;color:#173b63;margin:0 0 5px">' + escapeHTML(school.name) + '</h1><p style="margin:3px 0;color:#475569">' + escapeHTML([school.address,school.city,school.province].filter(Boolean).join(" · ") || "Coordonnées non renseignées") + '</p><p style="margin:3px 0;color:#475569">' + escapeHTML([school.phone,school.email].filter(Boolean).join(" · ")) + '</p><strong style="display:block;margin-top:7px">DOSSIER COMPLET DE L’ÉTABLISSEMENT</strong></div></div>';
  const summary = '<section class="export-section"><h2>Sommaire et état des données</h2><p><b>Année scolaire :</b> ' + escapeHTML(school.academicYear || "—") + '</p><p><b>Date de génération :</b> ' + escapeHTML(new Date().toLocaleString("fr-FR")) + '</p><table><thead><tr><th>Rubrique</th><th>Enregistrements</th></tr></thead><tbody>' + datasets.map(([label,rows]) => '<tr><td>' + escapeHTML(label) + '</td><td>' + rows.length + '</td></tr>').join("") + '</tbody></table></section>';
  const sections = datasets.map(([label,rows]) => {
    const heading = '<h2>' + escapeHTML(label) + ' <small>(' + rows.length + ')</small></h2>';
    if (!rows.length) return '<section class="export-section">' + heading + '<p class="empty">Aucune donnée enregistrée dans cette rubrique.</p></section>';
    const allKeys = Array.from(new Set(rows.flatMap(row => Object.keys(row))))
      .filter(key => !/(password|passwd|secret|access_token|refresh_token|api_key)/i.test(key))
      .sort((a,b) => a.localeCompare(b,"fr"));
    const records = rows.map((row,index) => {
      const fields = allKeys.filter(key => row[key] !== undefined && row[key] !== null && row[key] !== "");
      return '<article class="export-record"><h3>Enregistrement ' + (index + 1) + '</h3><table><tbody>' +
        fields.map(key => '<tr><th>' + escapeHTML(key.replace(/_/g," ")) + '</th><td>' + escapeHTML(exportValue(row[key])) + '</td></tr>').join("") +
        '</tbody></table></article>';
    }).join("");
    return '<section class="export-section">' + heading + records + '</section>';
  }).join("");
  const footer = '<p class="document-note" style="margin-top:28px">Document conservé par Dalzon Shule</p>';
  const style = '<style>.export-section{page-break-inside:auto;margin:0 0 22px}.export-section h2{font-size:14pt;color:#173b63;border-bottom:1px solid #cbd5e1;padding:0 0 7px;margin:22px 0 10px}.export-section h2 small{font-size:9pt;color:#64748b}.export-record{page-break-inside:avoid;margin:0 0 12px}.export-record h3{font-size:9pt;color:#334155;margin:8px 0 4px}.export-section table{font-size:8pt;table-layout:fixed;margin:0 0 8px}.export-section th{width:34%;background:#edf2f7}.export-section th,.export-section td{padding:4px 6px;overflow-wrap:anywhere;word-break:break-word}.empty{color:#64748b;font-style:italic}</style>';
  openPrintDocument("Dossier complet — " + school.name, header + summary + sections + footer);
}


function printAllStudentDossiers() {
  if (!(isAdmin() || isDirection() || isSecretariat())) return;
  const students = getVisibleStudents().slice().sort((a,b) => getStudentLabel(a).localeCompare(getStudentLabel(b),"fr"));
  if (!students.length) { window.alert("Aucun dossier élève à exporter."); return; }
  const school = getSchoolBranding();
  const pages = students.map((student,index) => {
    const cls = state.classes.find(x => String(x.id) === String(student.class_id)) || {};
    const id = String(student.id);
    const grades = getVisibleGrades().filter(x => String(x.student_id) === id);
    const attendance = filterBySchool(state.attendance).filter(x => String(x.student_id) === id);
    const payments = getVisiblePayments().filter(x => String(x.student_id) === id);
    const gradeRows = grades.map(x => '<tr><td>' + escapeHTML(getSubjectLabel(x.subject_id)) + '</td><td>' + escapeHTML(x.score ?? x.note ?? "—") + ' / ' + escapeHTML(x.max_score ?? 20) + '</td><td>' + escapeHTML(x.coefficient ?? 1) + '</td><td>' + formatDate(x.date || x.created_at) + '</td></tr>').join("") || '<tr><td colspan="4">Aucune note enregistrée</td></tr>';
    const attendanceRows = attendance.map(x => '<tr><td>' + formatDate(x.date || x.created_at) + '</td><td>' + escapeHTML(x.status || x.statut || "—") + '</td><td>' + escapeHTML(x.note || x.justification || "—") + '</td></tr>').join("") || '<tr><td colspan="3">Aucune présence enregistrée</td></tr>';
    const paymentRows = payments.map(x => '<tr><td>' + escapeHTML(x.receipt_number || x.id || "—") + '</td><td>' + escapeHTML(x.fee_label || "Frais scolaires") + '</td><td>' + escapeHTML(x.amount || 0) + ' ' + escapeHTML(x.currency || "USD") + '</td><td>' + formatDate(x.paid_at || x.created_at || x.date) + '</td></tr>').join("") || '<tr><td colspan="4">Aucun paiement enregistré</td></tr>';
    return '<section style="page-break-after:always;break-after:page"><h1 style="font-size:19pt;color:#173b63">' + escapeHTML(school.name || "Établissement") + '</h1><h2 style="margin:14px 0">DOSSIER SCOLAIRE — ' + (index+1) + '</h2><div class="grid"><div class="field"><b>Élève :</b> ' + escapeHTML(getStudentLabel(student)) + '</div><div class="field"><b>Matricule :</b> ' + escapeHTML(student.matricule || "—") + '</div><div class="field"><b>Classe :</b> ' + escapeHTML(cls.name || cls.class_name || "—") + '</div><div class="field"><b>Sexe :</b> ' + escapeHTML(getStudentSexLabel(student)) + '</div><div class="field"><b>Date de naissance :</b> ' + escapeHTML(getStudentBirthDateLabel(student)) + '</div><div class="field"><b>Lieu de naissance :</b> ' + escapeHTML(student.birth_place || "—") + '</div><div class="field"><b>Téléphone :</b> ' + escapeHTML(student.phone || "—") + '</div><div class="field"><b>Adresse :</b> ' + escapeHTML(student.address || "—") + '</div></div><h3>Notes et résultats</h3><table><thead><tr><th>Matière</th><th>Note</th><th>Coefficient</th><th>Date</th></tr></thead><tbody>' + gradeRows + '</tbody></table><h3 style="margin-top:18px">Présences et absences</h3><table><thead><tr><th>Date</th><th>Statut</th><th>Observation</th></tr></thead><tbody>' + attendanceRows + '</tbody></table><h3 style="margin-top:18px">Paiements scolaires</h3><table><thead><tr><th>Reçu</th><th>Motif</th><th>Montant</th><th>Date</th></tr></thead><tbody>' + paymentRows + '</tbody></table></section>';
  }).join("");
  openPrintDocument("Dossiers scolaires de tous les élèves", pages);
}

function exportStudentRecord(studentId) {
  const student = getVisibleStudents().find(item => String(item.id) === String(studentId));
  if (!student) return;
  const id = String(student.id);
  const cls = state.classes.find(item => String(item.id) === String(student.class_id)) || {};
  const payload = {
    exported_at: new Date().toISOString(),
    establishment: getSchoolBranding(),
    student: student,
    class: cls,
    grades: filterBySchool(state.grades).filter(item => String(item.student_id) === id),
    attendance: filterBySchool(state.attendance).filter(item => String(item.student_id) === id),
    payments: filterBySchool(state.payments).filter(item => String(item.student_id) === id),
    teacher_assignments: filterBySchool(state.teacher_class_subjects).filter(item => String(item.class_id) === String(student.class_id)),
    teachers: filterBySchool(state.teachers).filter(teacher => filterBySchool(state.teacher_class_subjects).some(item => String(item.class_id) === String(student.class_id) && String(item.teacher_id) === String(teacher.id))),
    subjects: filterBySchool(state.subjects).filter(subject => filterBySchool(state.teacher_class_subjects).some(item => String(item.class_id) === String(student.class_id) && String(item.subject_id) === String(subject.id)) || filterBySchool(state.grades).some(item => String(item.student_id) === id && String(item.subject_id) === String(subject.id))),
    class_subjects: filterBySchool(state.bulletin_class_subjects).filter(item => String(item.class_id) === String(student.class_id)),
    bulletin_assessments: filterBySchool(state.bulletin_student_assessments).filter(item => String(item.student_id) === id),
    account_profile: filterBySchool(state.profiles).find(profile => String(profile.id) === String(student.user_id || student.profile_id || "")) || null
  };
  downloadJson("dossier-eleve-" + (student.matricule || id) + ".json", payload);
}

function openPrintDocument(title, bodyHTML, format = "A4") {
  const isCard = format === "card";
  const old = document.getElementById("dalzon-document-preview");
  if (old) old.remove();

  const pageCSS = `
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#eef2f7;color:#172033;font-family:Arial,Helvetica,sans-serif}
    body{padding:24px}
    .paper{position:relative;background:#fff;color:#172033;width:210mm;min-height:297mm;margin:0 auto;padding:15mm;box-shadow:0 8px 32px rgba(15,23,42,.14);font-size:11pt;line-height:1.45}
    .brand{display:flex;align-items:center;gap:16px;border-bottom:3px solid #183b63;padding-bottom:14px;margin-bottom:22px}
    .brand img{width:76px;height:76px;object-fit:contain}
    .brand h1{font-size:19pt;letter-spacing:.2px;margin:0 0 5px;color:#173b63}
    .brand .muted{font-size:9pt;color:#596579;margin:3px 0}
    .brand strong{display:block;font-size:12pt;margin-top:8px;letter-spacing:.5px;color:#172033}
    table{width:100%;border-collapse:collapse;margin-top:18px;font-size:9.5pt}
    th{background:#eaf0f7;color:#183b63;font-weight:700}
    th,td{border:1px solid #b8c4d2;padding:9px 10px;text-align:left;vertical-align:middle}
    tbody tr:nth-child(even){background:#f8fafc}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0}
    .field{border:1px solid #cbd5e1;padding:12px;border-radius:6px;background:#fbfcfe;min-height:43px}
    .signature{display:flex;justify-content:space-between;gap:20px;margin-top:58px;page-break-inside:avoid}
    .signature div{flex:1;border-top:1px solid #64748b;padding-top:9px;text-align:center;font-size:9pt;color:#334155}
    .document-note{margin-top:20px;color:#64748b;font-size:8.5pt;text-align:center}
    ${isCard ? `
      @page{size:85.6mm 54mm;margin:0}
      html,body{width:85.6mm;height:54mm;background:#fff;padding:0}
      .paper{width:85.6mm;height:54mm;min-height:54mm;margin:0;padding:3.2mm;box-shadow:none;border:0;overflow:hidden;border-radius:2mm;font-size:7pt;line-height:1.2}
      .brand{gap:2.5mm;padding-bottom:2mm;margin-bottom:2.5mm;border-bottom:1.2mm solid #183b63}
      .brand img{width:12mm;height:12mm}
      .brand h1{font-size:9pt;margin:0 0 1mm}
      .brand .muted{font-size:5.5pt;margin:0}
      .brand strong{font-size:7pt;margin-top:1mm}
      .paper{padding:0!important}
      .student-card-side{width:85.6mm;height:54mm;padding:3mm;overflow:hidden;position:relative;background:#fff;border:1px solid #183b63;border-radius:1.8mm;page-break-after:always;break-after:page}
      .student-card-side:last-child{page-break-after:auto;break-after:auto}
      .student-card-front{background:linear-gradient(135deg,#fff 0%,#f4f8fc 100%)}
      .student-card-brand{display:flex;align-items:center;gap:2.5mm;border-bottom:1mm solid #183b63;padding-bottom:2mm;margin-bottom:2.5mm;min-height:13mm}
      .student-card-brand img{width:12mm;height:12mm;object-fit:contain}
      .student-card-brand h1{font-size:8.5pt;color:#173b63;margin:0 0 .7mm}
      .student-card-brand p{font-size:5pt;color:#526174;margin:0}
      .student-card-brand strong{display:block;font-size:7pt;color:#183b63;margin-top:.7mm;letter-spacing:.5px}
      .student-card-main{display:flex;gap:3mm;align-items:center}
      .student-card-photo{width:18mm;height:23mm;object-fit:cover;border:1px solid #aab7c7;border-radius:1mm;flex:none}
      .student-card-photo-placeholder{display:grid;place-items:center;color:#64748b;background:#f1f5f9;font-size:6pt}
      .student-card-info{min-width:0;flex:1}
      .student-card-info h2{font-size:8.5pt;margin:0 0 1.5mm;color:#183b63}
      .student-card-info p{font-size:6pt;margin:.8mm 0}
      .student-card-footer{display:flex;justify-content:space-between;align-items:center;position:absolute;bottom:2.5mm;left:3mm;right:3mm;border-top:1px solid #cbd5e1;padding-top:1.2mm;font-size:5pt;color:#475569}
      .student-card-back{background:linear-gradient(135deg,#f8fbff 0%,#edf3f9 100%)}
      .student-card-back-head{display:flex;justify-content:space-between;gap:3mm;border-bottom:1mm solid #183b63;padding-bottom:2mm;font-size:6pt;color:#183b63}
      .student-card-back-head span{font-size:5pt;letter-spacing:.5px}
      .student-card-back-content{display:grid;grid-template-columns:1fr 27mm;gap:3mm;padding-top:2.5mm}
      .student-card-back-content h2{font-size:6.5pt;color:#183b63;margin-bottom:1.5mm}
      .student-card-back-content p{font-size:5.5pt;margin:1.3mm 0;overflow-wrap:anywhere}
      .student-card-back-content aside{text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:5pt;color:#334155}
      .student-card-seal{width:17mm;height:17mm;object-fit:contain;display:block}
      .student-card-seal-wrap{width:19mm;height:19mm;display:grid;place-items:center}
      .student-card-back-content aside strong{font-size:5pt;margin-top:1mm}
      .student-card-back-content aside span{font-size:4.5pt;color:#64748b}
      .student-card-warning{position:absolute;left:3mm;right:3mm;bottom:8mm;border-top:1px solid #cbd5e1;padding-top:1.2mm;font-size:4.8pt;color:#475569}
      .student-card-back-foot{position:absolute;left:3mm;right:3mm;bottom:2mm;display:flex;justify-content:space-between;font-size:4.5pt;color:#64748b}
    ` : `
      @page{size:A4 portrait;margin:12mm}
      @media screen{.paper{max-width:100%;min-height:297mm}}
    `}
    @media print{
      html,body{background:#fff!important;padding:0!important}
      .paper{margin:0;box-shadow:none;max-width:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
      ${isCard ? "" : ".paper{width:186mm;min-height:273mm;padding:0}"}
    }
  `;

  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escapeHTML(title) + '</title><style>' + pageCSS + '</style></head><body><main class="paper">' +
    bodyHTML + '</main></body></html>';

  const overlay = document.createElement("div");
  overlay.id = "dalzon-document-preview";
  overlay.innerHTML = `
    <div class="dalzon-preview-backdrop">
      <section class="dalzon-preview-window" role="dialog" aria-modal="true" aria-label="Aperçu du document">
        <header class="dalzon-preview-toolbar">
          <div class="dalzon-preview-heading"><strong>${escapeHTML(title)}</strong><span>${isCard ? "Carte scolaire · format identité" : "Document officiel · format A4"}</span></div>
          <div class="dalzon-preview-actions">
            <button type="button" data-preview-print>Imprimer</button>
            <button type="button" data-preview-pdf>Enregistrer en PDF</button>
            <button type="button" data-preview-close aria-label="Fermer">✕</button>
          </div>
        </header>
        <iframe title="Aperçu du document" class="dalzon-preview-frame"></iframe>
      </section>
    </div>
  `;
  const style = document.createElement("style");
  style.textContent = `
    #dalzon-document-preview{position:fixed;inset:0;z-index:100000;background:rgba(9,18,32,.72);padding:12px}
    #dalzon-document-preview .dalzon-preview-backdrop{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
    #dalzon-document-preview .dalzon-preview-window{width:min(1180px,100%);height:100%;max-height:100%;display:flex;flex-direction:column;background:#f1f5f9;border-radius:14px;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,.35)}
    #dalzon-document-preview .dalzon-preview-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#101d30;color:#fff;flex-wrap:wrap}
    #dalzon-document-preview .dalzon-preview-heading{display:flex;flex-direction:column;gap:3px;min-width:140px}
    #dalzon-document-preview .dalzon-preview-heading strong{font-size:14px}
    #dalzon-document-preview .dalzon-preview-heading span{font-size:11px;color:#b8c7d9}
    #dalzon-document-preview .dalzon-preview-actions{display:flex;gap:8px;flex-wrap:wrap}
    #dalzon-document-preview button{border:0;border-radius:7px;padding:9px 12px;font-weight:700;font-size:12px;cursor:pointer;background:#e6edf5;color:#14243a}
    #dalzon-document-preview [data-preview-pdf]{background:#2563a6;color:#fff}
    #dalzon-document-preview [data-preview-close]{background:#334155;color:#fff}
    #dalzon-document-preview .dalzon-preview-frame{border:0;width:100%;height:100%;background:#eef2f7}
    @media(max-width:600px){#dalzon-document-preview{padding:0}#dalzon-document-preview .dalzon-preview-window{border-radius:0}#dalzon-document-preview .dalzon-preview-toolbar{padding:9px}#dalzon-document-preview .dalzon-preview-actions{width:100%}#dalzon-document-preview .dalzon-preview-actions button{flex:1;padding:10px 6px;font-size:11px}}
  `;
  overlay.appendChild(style);
  document.body.appendChild(overlay);

  const frame = overlay.querySelector("iframe");
  frame.srcdoc = html;
  const close = () => overlay.remove();
  overlay.querySelector("[data-preview-close]").addEventListener("click", close);
  overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
  overlay.querySelector("[data-preview-print]").addEventListener("click", () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch (error) { window.alert("L’impression n’a pas pu être lancée. Réessayez depuis le navigateur."); }
  });
  overlay.querySelector("[data-preview-pdf]").addEventListener("click", () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch (error) { window.alert("Pour obtenir le PDF, utilisez Imprimer puis choisissez « Enregistrer au format PDF »."); }
  });
  const onKey = event => { if (event.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } };
  document.addEventListener("keydown", onKey);
}

function getStudentBirthDateLabel(student) {
  const value = student?.birth_date || student?.date_of_birth || null;
  return value ? formatDate(value) : "—";
}

function getStudentSexLabel(student) {
  const value = String(student?.gender || student?.sex || "").trim().toLowerCase();
  if (["m", "masculin", "male", "garçon", "garcon"].includes(value)) return "Masculin";
  if (["f", "féminin", "feminin", "female", "fille"].includes(value)) return "Féminin";
  return value ? value.charAt(0).toLocaleUpperCase("fr") + value.slice(1) : "—";
}

function printStudentCard(studentId) {
  const student = getVisibleStudents().find(item => String(item.id) === String(studentId));
  if (!student) return;
  const school = getSchoolBranding();
  const cls = filterBySchool(state.classes).find(item => String(item.id) === String(student.class_id)) || {};
  const guardian = filterBySchool(state.student_guardians).find(item => String(item.student_id) === String(student.id)) || {};
  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo de l’établissement">' : "";
  const photo = student.photo_url
    ? '<img class="student-card-photo" src="' + escapeHTML(student.photo_url) + '" alt="Photo de l’élève">'
    : '<div class="student-card-photo student-card-photo-placeholder">PHOTO</div>';
  const seal = school.studiesSeal
    ? '<img class="student-card-seal" src="' + escapeHTML(school.studiesSeal) + '" alt="Sceau de la direction des études">'
    : "";
  const front = '<section class="student-card-side student-card-front"><div class="student-card-brand">' + logo +
    '<div><h1>' + escapeHTML(school.name) + '</h1><p>' + escapeHTML([school.address, school.city, school.phone].filter(Boolean).join(" · ")) +
    '</p><strong>CARTE D’ÉLÈVE</strong></div></div><div class="student-card-main">' + photo +
    '<div class="student-card-info"><h2>' + escapeHTML(getStudentLabel(student)) + '</h2>' +
    '<p><b>Matricule :</b> ' + escapeHTML(student.matricule || "—") + '</p>' +
    '<p><b>Classe :</b> ' + escapeHTML(cls.name || cls.class_name || "—") + '</p>' +
    '<p><b>Année scolaire :</b> ' + escapeHTML(school.academicYear || "—") + '</p>' +
    '<p><b>Date de naissance :</b> ' + escapeHTML(getStudentBirthDateLabel(student)) + '</p>' +
    '<p><b>Sexe :</b> ' + escapeHTML(getStudentSexLabel(student)) + '</p></div></div>' +
    '<div class="student-card-footer"><span>Carte personnelle — non cessible</span><span>' +
    escapeHTML(school.schoolCode || "Établissement scolaire") + '</span></div></section>';
  const back = '<section class="student-card-side student-card-back"><div class="student-card-back-head">' +
    '<strong>' + escapeHTML(school.name) + '</strong><span>INFORMATIONS AU VERSO</span></div>' +
    '<div class="student-card-back-content"><div><h2>RENSEIGNEMENTS</h2>' +
    '<p><b>Adresse :</b> ' + escapeHTML(school.address || school.city || "—") + '</p>' +
    '<p><b>Téléphone de l’école :</b> ' + escapeHTML(school.phone || "—") + '</p>' +
    '<p><b>Contact responsable :</b> ' + escapeHTML(guardian.phone || guardian.telephone || student.guardian_phone || "—") + '</p>' +
    '<p><b>Personne à contacter :</b> ' + escapeHTML(guardian.name || guardian.full_name || student.guardian_name || "—") + '</p></div>' +
    '<aside><div class="student-card-seal-wrap">' + seal + '</div>' +
    '<strong>' + escapeHTML(school.studiesSealManager || "Direction des études") + '</strong>' +
    '<span>Signature et cachet</span></aside></div>' +
    '<div class="student-card-warning">Cette carte demeure la propriété de l’établissement. En cas de perte, veuillez la remettre ou la signaler au secrétariat.</div>' +
    '<div class="student-card-back-foot"><span>Matricule : ' + escapeHTML(student.matricule || "—") + '</span><span>Valable pour l’année scolaire ' + escapeHTML(school.academicYear || "—") + '</span></div></section>';
  openPrintDocument("Carte d’élève recto-verso — " + getStudentLabel(student), front + back, "card");
}


function printClassRoster(classId) {
  const cls = filterBySchool(state.classes).find(item => String(item.id) === String(classId));
  if (!cls) return;
  const students = filterBySchool(state.students).filter(item => String(item.class_id) === String(classId));
  const school = getSchoolBranding();
  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo">' : "";
  const rows = students.map((student,index) => '<tr><td>' + (index+1) + '</td><td>' + escapeHTML(getStudentLabel(student)) + '</td><td>' + escapeHTML(student.matricule || "—") + '</td><td>' + escapeHTML(getStudentSexLabel(student)) + '</td><td>' + escapeHTML(getStudentBirthDateLabel(student)) + '</td><td>' + escapeHTML(student.phone || "") + '</td></tr>').join("");
  const body = '<div class="brand">' + logo + '<div><h1>' + escapeHTML(school.name) + '</h1><div class="muted">' + escapeHTML(school.address || school.city) + ' · ' + escapeHTML(school.phone) + '</div><strong>LISTE DES ÉLÈVES — ' + escapeHTML(cls.name || cls.class_name || "Classe") + '</strong><div class="muted">Année scolaire : ' + escapeHTML(school.academicYear) + ' · Effectif : ' + students.length + '</div></div></div><table><thead><tr><th>N°</th><th>Nom complet</th><th>Matricule</th><th>Sexe</th><th>Date de naissance</th><th>Téléphone</th></tr></thead><tbody>' + rows + '</tbody></table><div class="signature"><div>Secrétariat</div><div>Direction</div><div>Cachet de l’établissement</div></div>';
  openPrintDocument("Liste de classe - " + (cls.name || cls.class_name || ""), body);
}

function printGradeSheet(classId, subjectId) {
  const cls = filterBySchool(state.classes).find(item => String(item.id) === String(classId));
  const subject = filterBySchool(state.subjects).find(item => String(item.id) === String(subjectId));
  if (!cls || !subject) {
    window.alert("Choisissez une classe et une matière.");
    return;
  }
  const students = filterBySchool(state.students).filter(item => String(item.class_id) === String(classId));
  const grades = getVisibleGrades().filter(item => String(item.subject_id) === String(subjectId));
  const school = getSchoolBranding();
  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo">' : "";
  const rows = students.map((student,index) => {
    const studentGrades = grades.filter(item => String(item.student_id) === String(student.id));
    const values = studentGrades.map(item => escapeHTML(item.score ?? item.note ?? "—") + " / " + escapeHTML(item.max_score ?? "20")).join(", ") || "—";
    return '<tr><td>' + (index+1) + '</td><td>' + escapeHTML(getStudentLabel(student)) + '</td><td>' + escapeHTML(student.matricule || "—") + '</td><td>' + values + '</td><td></td></tr>';
  }).join("");
  const body = '<div class="brand">' + logo + '<div><h1>' + escapeHTML(school.name) + '</h1><div class="muted">' + escapeHTML(school.address || school.city) + '</div><strong>FICHE DE COTATION PAR COURS</strong><div class="muted">Classe : ' + escapeHTML(cls.name || cls.class_name || "") + ' · Matière : ' + escapeHTML(subject.name || subject.title || "") + ' · Année : ' + escapeHTML(school.academicYear) + '</div></div></div><table><thead><tr><th>N°</th><th>Élève</th><th>Matricule</th><th>Points enregistrés</th><th>Signature</th></tr></thead><tbody>' + rows + '</tbody></table><div class="signature"><div>Enseignant</div><div>Titulaire</div><div>Direction</div></div>';
  openPrintDocument("Fiche de cotation - " + (subject.name || subject.title || ""), body);
}


function printAllPaymentReceipts() {
  const payments = getVisiblePayments().filter(payment => {
    const status = String(payment.status || payment.statut || "paid").toLowerCase();
    return status.includes("paid") || status.includes("payé") || status.includes("complete");
  });
  if (!payments.length) { window.alert("Aucun paiement acquitté à imprimer."); return; }
  const students = getVisibleStudents();
  const pages = payments.map(payment => {
    const student = students.find(x => String(x.id) === String(payment.student_id)) || {};
    const cls = state.classes.find(x => String(x.id) === String(student.class_id)) || {};
    const school = getSchoolBranding(payment.school_id || student.school_id || null);
    const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo ' + escapeHTML(school.name) + '">' : "";
    return '<section style="page-break-after:always;break-after:page"><div class="brand">' + logo + '<div><h1 style="color:' + escapeHTML(school.primaryColor) + '">' + escapeHTML(school.name) + '</h1><div class="muted">' + escapeHTML(school.address) + ' · ' + escapeHTML(school.phone) + ' · ' + escapeHTML(school.email) + '</div><strong>REÇU DE PAIEMENT DES FRAIS SCOLAIRES</strong></div></div><div class="grid"><div class="field"><b>N° reçu :</b> ' + escapeHTML(payment.receipt_number || payment.id || "—") + '</div><div class="field"><b>Date :</b> ' + escapeHTML(formatDate(payment.paid_at || payment.created_at || payment.date)) + '</div><div class="field"><b>Élève :</b> ' + escapeHTML(getStudentLabel(student)) + '</div><div class="field"><b>Matricule :</b> ' + escapeHTML(student.matricule || "—") + '</div><div class="field"><b>Classe :</b> ' + escapeHTML(cls.name || cls.class_name || "—") + '</div><div class="field"><b>Année scolaire :</b> ' + escapeHTML(school.academicYear) + '</div></div><table><thead><tr><th>Motif / Frais</th><th>Mode de paiement</th><th>Montant</th><th>Statut</th></tr></thead><tbody><tr><td>' + escapeHTML(payment.fee_label || "Frais scolaires") + '</td><td>' + escapeHTML(payment.payment_method || "—") + '</td><td><b>' + escapeHTML(payment.amount) + ' ' + escapeHTML(payment.currency || "USD") + '</b></td><td>' + escapeHTML(payment.status || "paid") + '</td></tr></tbody></table><div class="signature"><div>Parent / Élève</div><div>' + (school.financeSeal ? '<img src="' + escapeHTML(school.financeSeal) + '" alt="Sceau comptabilité" style="width:68px;height:58px;object-fit:contain;display:block;margin:0 auto 5px">' : '') + (school.financeSealManager ? escapeHTML(school.financeSealManager) + '<br>' : '') + 'Responsable financier</div></div></section>';
  }).join("");
  openPrintDocument("Reçus de paiement — " + payments.length + " reçus", pages);
}

function printPaymentReceipt(paymentId) {
  const payment = getVisiblePayments().find(item => String(item.id) === String(paymentId));
  if (!payment) return;
  const student = getVisibleStudents().find(item => String(item.id) === String(payment.student_id)) || {};
  const cls = state.classes.find(item => String(item.id) === String(student.class_id)) || {};
  const school = getSchoolBranding(payment.school_id || student.school_id || null);
  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo ' + escapeHTML(school.name) + '">' : "";
  const body = '<div class="brand">' + logo + '<div><h1 style="color:' + escapeHTML(school.primaryColor) + '">' + escapeHTML(school.name) + '</h1><div class="muted">' + escapeHTML(school.address) + ' · ' + escapeHTML(school.phone) + ' · ' + escapeHTML(school.email) + '</div><strong>REÇU DE PAIEMENT DES FRAIS SCOLAIRES</strong></div></div>' +
    '<div class="grid"><div class="field"><b>N° reçu :</b> ' + escapeHTML(payment.receipt_number || payment.id || "—") + '</div><div class="field"><b>Date :</b> ' + escapeHTML(formatDate(payment.paid_at || payment.created_at || payment.date)) + '</div><div class="field"><b>Élève :</b> ' + escapeHTML(getStudentLabel(student)) + '</div><div class="field"><b>Matricule :</b> ' + escapeHTML(student.matricule || "—") + '</div><div class="field"><b>Classe :</b> ' + escapeHTML(cls.name || cls.class_name || "—") + '</div><div class="field"><b>Année scolaire :</b> ' + escapeHTML(school.academicYear) + '</div></div>' +
    '<table><thead><tr><th>Motif / Frais</th><th>Mode de paiement</th><th>Montant</th><th>Statut</th></tr></thead><tbody><tr><td>' + escapeHTML(payment.fee_label || "Frais scolaires") + '</td><td>' + escapeHTML(payment.payment_method || "—") + '</td><td><b>' + escapeHTML(payment.amount) + ' ' + escapeHTML(payment.currency || "USD") + '</b></td><td>' + escapeHTML(payment.status || "paid") + '</td></tr></tbody></table><div class="signature"><div>Parent / Élève</div><div>' + (school.financeSeal ? '<img src="' + escapeHTML(school.financeSeal) + '" alt="Sceau comptabilité" style="width:52px;height:42px;object-fit:contain;display:block;margin:0 auto 4px">' : '') + (school.financeSealManager ? escapeHTML(school.financeSealManager) + '<br>' : '') + 'Responsable financier</div></div>';
  openPrintDocument("Reçu de paiement " + (payment.receipt_number || ""), body);
}

function renderSchoolSettings() {
  if (!(isAdmin() || isDirection())) {
    setContent(emptyState("fa-solid fa-lock", "Accès réservé", "La configuration de l'établissement est réservée à la direction."));
    return;
  }
  const schoolId = getCurrentSchoolId();
  const school = state.schools.find(item => String(item.id) === String(schoolId)) || {};
  if (!schoolId || !school.id) {
    setContent(pageHeader("Mon établissement", "Aucun établissement n'est associé à ce compte.") + '<div class="card">Demandez à l’administrateur de rattacher votre compte à un établissement.</div>');
    return;
  }
  const logoPreview = school.logo_url ? '<img src="' + escapeHTML(school.logo_url) + '" alt="Logo actuel" style="width:76px;height:76px;object-fit:contain;background:#fff;border-radius:12px;padding:5px">' : "";
  setContent(pageHeader("Mon établissement", "Le nom, le logo et les couleurs de votre établissement sont appliqués à l’interface et aux documents scolaires.", '<button class="btn btn-secondary" type="button" id="export-school-data"><i class="fa-solid fa-download"></i> Exporter toutes les données</button>') +
    '<div class="card"><form id="school-settings-form"><div class="form-grid">' +
    '<div><label class="form-label">Nom officiel de l’établissement</label><input class="app-input" name="name" required value="' + escapeHTML(school.name || "") + '"></div>' +
    '<div><label class="form-label">Nom court</label><input class="app-input" name="short_name" value="' + escapeHTML(school.short_name || "") + '"></div>' +
    '<div><label class="form-label">Province éducationnelle</label><input class="app-input" name="province_educationnelle" value="' + escapeHTML(school.province_educationnelle || school.province || "") + '"></div>' +
    '<div><label class="form-label">Ville</label><input class="app-input" name="city" value="' + escapeHTML(school.city || "") + '"></div>' +
    '<div><label class="form-label">Commune / Territoire</label><input class="app-input" name="commune" value="' + escapeHTML(school.commune || "") + '"></div>' +
    '<div><label class="form-label">Code de l’école</label><input class="app-input" name="school_code" value="' + escapeHTML(school.school_code || "") + '"></div>' +
    '<div><label class="form-label">Téléphone</label><input class="app-input" name="phone" value="' + escapeHTML(school.phone || "") + '"></div>' +
    '<div><label class="form-label">E-mail</label><input class="app-input" name="email" type="email" value="' + escapeHTML(school.email || "") + '"></div>' +
    '<div><label class="form-label">Adresse</label><input class="app-input" name="address" value="' + escapeHTML(school.address || "") + '"></div>' +
    '<div><label class="form-label">Année scolaire</label><input class="app-input" name="current_academic_year" value="' + escapeHTML(school.current_academic_year || getCurrentAcademicYear()) + '" placeholder="2026-2027"></div>' +
    '<div><label class="form-label">Couleur principale</label><input class="app-input" type="color" name="primary_color" value="' + escapeHTML(school.primary_color || "#2589ff") + '" style="padding:5px"></div>' +
    '<div><label class="form-label">Couleur secondaire</label><input class="app-input" type="color" name="secondary_color" value="' + escapeHTML(school.secondary_color || "#24d18b") + '" style="padding:5px"></div>' +
    '</div><div style="margin-top:16px"><label class="form-label">Logo de l’établissement</label><input class="app-input" id="school-logo-file" type="file" accept="image/png,image/jpeg,image/webp"><div style="display:flex;align-items:center;gap:12px;margin-top:10px">' + logoPreview + '<span style="color:var(--muted);font-size:12px">Utilisé sur les reçus, cartes d’élèves, fiches et relevés de notes. Le bulletin conserve son modèle propre.</span></div></div>' +
    '<p id="school-settings-error" role="alert" style="display:none;color:#ff91a0;margin-top:12px"></p><p id="school-settings-success" role="status" style="display:none;color:#24d18b;margin-top:12px"></p><button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button></form></div>');
  getElement("export-school-data")?.addEventListener("click", exportSchoolData);
  getElement("school-settings-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const errorBox = getElement("school-settings-error");
    const successBox = getElement("school-settings-success");
    if (errorBox) errorBox.style.display = "none";
    if (successBox) successBox.style.display = "none";
    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get("name") || "").trim(),
      short_name: String(data.get("short_name") || "").trim() || null,
      province_educationnelle: String(data.get("province_educationnelle") || "").trim() || null,
      city: String(data.get("city") || "").trim() || null,
      commune: String(data.get("commune") || "").trim() || null,
      school_code: String(data.get("school_code") || "").trim() || null,
      phone: String(data.get("phone") || "").trim() || null,
      email: String(data.get("email") || "").trim() || null,
      address: String(data.get("address") || "").trim() || null,
      current_academic_year: String(data.get("current_academic_year") || "").trim() || null,
      primary_color: String(data.get("primary_color") || "#2589ff"),
      secondary_color: String(data.get("secondary_color") || "#24d18b")
    };
    if (!payload.name) {
      if (errorBox) { errorBox.textContent = "Le nom de l'établissement est obligatoire."; errorBox.style.display = "block"; }
      return;
    }
    try {
      const file = getElement("school-logo-file")?.files?.[0];
      if (file) {
        if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) throw new Error("Choisissez un logo PNG, JPG ou WEBP de 3 Mo maximum.");
        const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
        const path = String(schoolId) + "/logo-" + Date.now() + "." + extension;
        const upload = await getSupabase().storage.from("school-logos").upload(path, file, {upsert:true, contentType:file.type});
        if (upload.error) throw upload.error;
        const publicData = getSupabase().storage.from("school-logos").getPublicUrl(path).data;
        payload.logo_url = publicData.publicUrl;
      }
      const { data: savedSchool, error: saveError } = await getSupabase()
        .from("schools")
        .update(payload)
        .eq("id", schoolId)
        .select("*")
        .maybeSingle();
      if (saveError) throw saveError;
      if (!savedSchool) throw new Error("Aucun établissement n'a été modifié. Vérifiez que votre compte est bien associé à cette école et que les autorisations Supabase sont actives.");
      state.schools = state.schools.filter(item => String(item.id) !== String(schoolId)).concat(savedSchool);
      await loadData();
      applySchoolBranding();
      if (successBox) { successBox.textContent = "Les informations, le logo et les couleurs de l’établissement ont été enregistrés et appliqués."; successBox.style.display = "block"; }
    } catch (error) {
      console.error("Erreur configuration établissement :", error);
      if (errorBox) { errorBox.textContent = error.message || "Impossible d'enregistrer l'établissement."; errorBox.style.display = "block"; }
    }
  });
}

/* =========================================================
   NOTES
   ========================================================= */

function canManageGrades() {
  return isAdmin() || isDirection() || isSecretariat() || isTeacher();
}

function getVisibleStudents() {
  const students = filterBySchool(state.students);
  const role = getRole();
  const profile = currentProfile || currentUser?.profile || {};
  const userId = String(profile.id || currentUser?.id || "");
  const matricule = String(profile.matricule || currentUser?.matricule || "");

  if (isAdmin() || isDirection() || isSecretariat() || isTeacher() || isGestion()) {
    return students;
  }

  if (role === "student") {
    return students.filter(student =>
      String(student.user_id || student.profile_id || student.auth_user_id || "") === userId ||
      (matricule && String(student.matricule || "") === matricule)
    );
  }

  if (role === "parent") {
    return students.filter(student =>
      String(student.parent_profile_id || student.parent_user_id || student.guardian_user_id || "") === userId ||
      String(student.parent_id || "") === userId
    );
  }

  return [];
}

function getTeacherAssignments() {
  const userId = String(currentProfile?.id || currentUser?.id || currentUser?.authUserId || "");
  const teacher = filterBySchool(state.teachers).find(item =>
    [item.user_id, item.profile_id, item.auth_user_id, item.id]
      .some(value => value && String(value) === userId)
  );
  const teacherId = String(teacher?.id || currentUser?.teacherId || "");
  const courses = filterBySchool(state.teacher_class_subjects).filter(item =>
    teacherId && String(item.teacher_id || "") === teacherId
  );
  return {
    teacherId,
    courses,
    classIds: new Set(courses.map(course => String(course.class_id))),
    subjectIds: new Set(courses.map(course => String(course.subject_id)))
  };
}

function getVisibleGrades() {
  const grades = filterBySchool(state.grades);
  if (isAdmin() || isDirection() || isSecretariat() || isGestion()) return grades;
  if (isTeacher()) {
    const assignment = getTeacherAssignments();
    const visibleStudentIds = new Set(
      getVisibleStudents()
        .filter(student => assignment.classIds.has(String(student.class_id || "")))
        .map(student => String(student.id))
    );
    return grades.filter(grade =>
      visibleStudentIds.has(String(grade.student_id || "")) &&
      assignment.subjectIds.has(String(grade.subject_id || ""))
    );
  }
  const ids = new Set(getVisibleStudents().map(student => String(student.id)));
  return grades.filter(grade => ids.has(String(grade.student_id || "")));
}

function getStudentLabel(student) {
  return [
    student?.first_name,
    student?.last_name
  ].filter(Boolean).join(" ") || student?.name || student?.matricule || "Élève";
}

function getSubjectLabel(subjectId) {
  const subject = state.subjects.find(item => String(item.id) === String(subjectId));
  return subject?.name || subject?.title || subjectId || "Matière";
}

function renderGrades() {
  const grades = getVisibleGrades();
  const canManage = canManageGrades();
  const assignment = isTeacher() ? getTeacherAssignments() : null;
  const students = isTeacher()
    ? getVisibleStudents().filter(student => assignment.classIds.has(String(student.class_id)))
    : getVisibleStudents();
  const availableSubjects = isTeacher()
    ? filterBySchool(state.subjects).filter(subject => assignment.subjectIds.has(String(subject.id)))
    : filterBySchool(state.subjects);
  const availableClasses = filterBySchool(state.classes).filter(cls => !isTeacher() || assignment.classIds.has(String(cls.id)));
  const classOptions = availableClasses.map(cls => '<option value="' + escapeHTML(cls.id) + '">' + escapeHTML(cls.name || cls.class_name || "Classe") + '</option>').join("");
  const subjectOptions = availableSubjects.map(subject =>
    `<option value="${escapeHTML(subject.id)}">${escapeHTML(subject.name || subject.title || "Matière")}</option>`
  ).join("");
  const studentOptions = students.map(student =>
    `<option value="${escapeHTML(student.id)}">${escapeHTML(getStudentLabel(student))}</option>`
  ).join("");

  setContent(`
    ${pageHeader(
      "Notes",
      canManage
        ? (isTeacher()
          ? "Saisissez directement les points des élèves dans les cours qui vous sont attribués."
          : "L'administration peut saisir et corriger directement les résultats de toutes les classes.")
        : "Consulter les résultats qui vous concernent.",
      `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-secondary" type="button" id="export-grades-csv"><i class="fa-solid fa-file-csv"></i> Télécharger les notes</button><button class="btn btn-secondary" type="button" data-open-bulletins><i class="fa-solid fa-file-pdf"></i> Voir les bulletins</button></div>`
    )}

    ${canManage ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:8px">Saisie directe des points</h3>
        <p style="color:var(--muted);font-size:12px;margin-bottom:14px">Les points enregistrés sont immédiatement pris en compte dans le bulletin. Aucune validation préalable n'est nécessaire.</p>
        ${students.length && availableSubjects.length ? `
          <form id="grade-form">
            <input type="hidden" id="grade-id" name="grade_id" value="">
            <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
              <div><label class="form-label" for="grade-class">Classe</label><select class="app-input" id="grade-class" required><option value="">1. Choisir une classe</option>${classOptions}</select></div>
              <div><label class="form-label" for="grade-student-search">Rechercher l'élève</label><input class="app-input" id="grade-student-search" type="search" placeholder="Nom ou matricule" disabled></div>
              <div><label class="form-label" for="grade-student">Élève</label><select class="app-input" id="grade-student" name="student_id" required disabled><option value="">2. Choisir un élève</option></select></div>
              <div>
                <label class="form-label" for="grade-subject">Matière</label>
                <select class="app-input" id="grade-subject" name="subject_id" required><option value="">Choisir une matière</option>${subjectOptions}</select>
              </div>
              <div>
                <label class="form-label" for="grade-score">Note obtenue</label>
                <input class="app-input" id="grade-score" name="score" type="number" min="0" step="0.01" required placeholder="Ex. 14">
              </div>
              <div>
                <label class="form-label" for="grade-coefficient">Coefficient</label>
                <input class="app-input" id="grade-coefficient" name="coefficient" type="number" min="0.01" step="0.01" value="1" required>
              </div>
              <div><label class="form-label" for="grade-period">Période</label><select class="app-input" id="grade-period" name="period_number" required><option value="1">1ère période</option><option value="2">2ème période</option><option value="3">3ème période</option><option value="4">4ème période</option></select></div>
              <div><label class="form-label" for="grade-type">Type d'évaluation</label><select class="app-input" id="grade-type" name="evaluation_type" required><option value="journal">Travaux journaliers</option><option value="exam">Examen semestriel</option></select></div>
              <div><label class="form-label" for="grade-max-score">Note maximale</label><input class="app-input" id="grade-max-score" name="max_score" type="number" min="0.01" step="0.01" value="20" required></div>
              <div><label class="form-label" for="grade-date">Date</label><input class="app-input" id="grade-date" name="date" type="date" value="${new Date().toISOString().slice(0,10)}" required></div>
            </div>
            <p id="grade-form-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
            <button class="btn btn-primary" id="grade-submit" type="submit" style="margin-top:14px"><i class="fa-solid fa-floppy-disk"></i> Enregistrer directement</button>
          </form>
        ` : `<p style="color:var(--muted)">${isTeacher() ? "Aucun cours ne vous est encore attribué. Contactez l'administration pour associer vos cours." : "Ajoutez d'abord des élèves et chargez le programme de la classe."}</p>`}
      </div>
    ` : ""}

    <div class="card">
      ${grades.length ? `
        <div class="table-container">
          <table>
            <thead><tr><th>Élève</th><th>Matière</th><th>Note</th><th>Coefficient</th><th>Période</th><th>Date</th>${canManage ? "<th>Action</th>" : ""}</tr></thead>
            <tbody>
              ${grades.slice().sort((a,b) => String(b.date || b.created_at || "").localeCompare(String(a.date || a.created_at || ""))).map(grade => {
                const student = students.find(item => String(item.id) === String(grade.student_id));
                return `<tr>
                  <td>${escapeHTML(grade.student_name || (student ? getStudentLabel(student) : "Élève"))}</td>
                  <td>${escapeHTML(grade.subject_name || getSubjectLabel(grade.subject_id))}</td>
                  <td><span class="badge">${escapeHTML(grade.score ?? grade.note ?? "—")} / ${escapeHTML(grade.max_score ?? 20)}</span></td>
                  <td>${escapeHTML(grade.coefficient ?? "1")}</td>
                  <td>${escapeHTML(grade.period_number ?? "—")}</td>
                  <td>${formatDate(grade.date || grade.created_at)}</td>
                  ${canManage ? `<td><button class="btn" type="button" data-edit-grade="${escapeHTML(grade.id)}"><i class="fa-solid fa-pen"></i> Modifier</button></td>` : ""}
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : emptyState("fa-solid fa-graduation-cap","Aucune note disponible","Les résultats enregistrés apparaîtront ici.")}
    </div>
    <div class="card no-print" style="margin-top:16px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:10px">Fiche de points par cours</h3>
      <div class="form-grid">
        <div><label class="form-label" for="grade-sheet-class">Classe</label><select class="app-input" id="grade-sheet-class"><option value="">Choisir une classe</option>${classOptions}</select></div>
        <div><label class="form-label" for="grade-sheet-subject">Matière</label><select class="app-input" id="grade-sheet-subject"><option value="">Choisir une matière</option>${subjectOptions}</select></div>
      </div>
      <button class="btn btn-secondary" type="button" id="print-grade-sheet" style="margin-top:12px"><i class="fa-solid fa-print"></i> Imprimer la fiche de points</button>
    </div>
  `);

  getElement("print-grade-sheet")?.addEventListener("click", () => printGradeSheet(getElement("grade-sheet-class")?.value, getElement("grade-sheet-subject")?.value));

  const classSelect = getElement("grade-class");
  const studentSelect = getElement("grade-student");
  const studentSearch = getElement("grade-student-search");
  const fillGradeStudents = () => {
    if (!studentSelect) return;
    const classId = String(classSelect?.value || "");
    const query = String(studentSearch?.value || "").trim().toLocaleLowerCase("fr");
    const list = students.filter(student => String(student.class_id) === classId)
      .filter(student => (getStudentLabel(student) + " " + (student.matricule || "")).toLocaleLowerCase("fr").includes(query));
    studentSelect.innerHTML = '<option value="">Choisir un élève (' + list.length + ')</option>' +
      list.map(student => '<option value="' + escapeHTML(student.id) + '">' + escapeHTML(getStudentLabel(student)) + '</option>').join("");
    studentSelect.disabled = !classId || !list.length;
    if (studentSearch) studentSearch.disabled = !classId;
  };
  classSelect?.addEventListener("change", () => { if (studentSearch) studentSearch.value = ""; fillGradeStudents(); });
  studentSearch?.addEventListener("input", fillGradeStudents);

  getElement("export-grades-csv")?.addEventListener("click", () => {
    const rows = getVisibleGrades();
    const header = ["Eleve","Matricule","Classe","Matiere","Note","Max","Coefficient","Periode","Type","Date","Annee scolaire"];
    const lines = rows.map(grade => {
      const student = state.students.find(item => String(item.id) === String(grade.student_id)) || {};
      const cls = state.classes.find(item => String(item.id) === String(student.class_id)) || {};
      return [getStudentLabel(student),student.matricule || "",cls.name || cls.class_name || "",getSubjectLabel(grade.subject_id),grade.score ?? grade.note ?? "",grade.max_score ?? "",grade.coefficient ?? "",grade.period_number ?? "",grade.evaluation_type ?? "",grade.date ?? "",grade.academic_year ?? ""];
    });
    const csv = [header,...lines].map(row => row.map(value => '"' + String(value ?? "").replace(/"/g,'""') + '"').join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "dalzon-shule-notes-" + new Date().toISOString().slice(0,10) + ".csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  });

  const form = getElement("grade-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveGrade(form);
  });
  document.querySelectorAll("[data-edit-grade]").forEach(button => {
    button.addEventListener("click", () => {
      const grade = state.grades.find(item => String(item.id) === button.dataset.editGrade);
      if (!grade) return;
      const fields = {
        "grade-id": grade.id,
        "grade-subject": grade.subject_id,
        "grade-score": grade.score ?? grade.note ?? "",
        "grade-coefficient": grade.coefficient ?? 1,
        "grade-period": grade.period_number ?? 1,
        "grade-type": grade.evaluation_type || "journal",
        "grade-max-score": grade.max_score ?? 20,
        "grade-date": String(grade.date || grade.created_at || "").slice(0, 10)
      };
      Object.entries(fields).forEach(([id, value]) => {
        const field = getElement(id);
        if (field) field.value = value;
      });
      const studentRecord = students.find(item => String(item.id) === String(grade.student_id));
      if (classSelect && studentRecord) {
        classSelect.value = String(studentRecord.class_id || "");
        fillGradeStudents();
        if (studentSelect) studentSelect.value = String(grade.student_id);
      }
      const submit = getElement("grade-submit");
      if (submit) submit.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Enregistrer la correction';
      getElement("grade-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  const bulletinButton = document.querySelector("[data-open-bulletins]");
  if (bulletinButton) bulletinButton.addEventListener("click", () => navigate("bulletins"));
}

async function saveGrade(form) {
  if (!canManageGrades()) return;
  const data = new FormData(form);
  const studentId = String(data.get("student_id") || "").trim();
  const subjectId = String(data.get("subject_id") || "").trim();
  const score = Number(String(data.get("score") || "").replace(",", "."));
  const coefficient = Number(String(data.get("coefficient") || "1").replace(",", "."));
  const date = String(data.get("date") || "").trim();
  const periodNumber = Number(data.get("period_number") || 0);
  const evaluationType = String(data.get("evaluation_type") || "journal");
  const maxScore = Number(String(data.get("max_score") || "20").replace(",", "."));
  const errorBox = getElement("grade-form-error");
  const student = state.students.find(item => String(item.id) === studentId);
  const subject = state.subjects.find(item => String(item.id) === subjectId);

  if (!student || !subject || !Number.isFinite(score) || score < 0 ||
      !Number.isFinite(coefficient) || coefficient <= 0 || !date ||
      ![1,2,3,4].includes(periodNumber) || !Number.isFinite(maxScore) ||
      maxScore <= 0 || score > maxScore) {
    if (errorBox) {
      errorBox.textContent = "Vérifiez l'élève, la matière, la note, le coefficient et la date.";
      errorBox.style.display = "block";
    }
    return;
  }

  if (isTeacher()) {
    const assignment = getTeacherAssignments();
    const allowed = assignment.courses.some(course =>
      String(course.class_id) === String(student.class_id) &&
      String(course.subject_id) === subjectId
    );
    if (!allowed) {
      if (errorBox) {
        errorBox.textContent = "Cette matière n'est pas attribuée à votre compte pour la classe de cet élève.";
        errorBox.style.display = "block";
      }
      return;
    }
  }

  const sample = state.grades[0] || {};
  const scoreColumn = Object.prototype.hasOwnProperty.call(sample, "note") &&
    !Object.prototype.hasOwnProperty.call(sample, "score") ? "note" : "score";
  const payload = {
    student_id: studentId,
    subject_id: subjectId,
    [scoreColumn]: score,
    coefficient,
    date,
    period_number: periodNumber,
    evaluation_type: evaluationType,
    max_score: maxScore,
    academic_year: getCurrentAcademicYear()
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;
  const gradeId = String(data.get("grade_id") || "").trim();

  try {
    const result = gradeId
      ? await getSupabase().from("grades").update(payload).eq("id", gradeId)
      : await getSupabase().from("grades").insert(payload);
    if (result.error) throw result.error;
    await loadData();
    renderGrades();
  } catch (error) {
    console.error("Erreur saisie note :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer la note. Vérifiez les colonnes et les autorisations de la table grades.";
      errorBox.style.display = "block";
    }
  }
}

function getCurrentAcademicYear() {
  const schoolId=getCurrentSchoolId();
  const setting=state.bulletin_school_settings.find(x=>String(x.school_id)===String(schoolId));
  const school=state.schools.find(x=>String(x.id)===String(schoolId))||{};
  if(setting?.current_academic_year||school.current_academic_year)return setting?.current_academic_year||school.current_academic_year;
  const d=new Date(),y=d.getFullYear();return d.getMonth()>=7?y+"-"+(y+1):(y-1)+"-"+y;
}

function renderBulletins() {
  const personal=isStudent()||isParent(), canConfigure=isAdmin()||isDirection()||isSecretariat();
  const students=getVisibleStudents(), classes=filterBySchool(state.classes), schoolId=getCurrentSchoolId();
  const school=state.schools.find(x=>String(x.id)===String(schoolId))||{};
  const settings=state.bulletin_school_settings.find(x=>String(x.school_id)===String(schoolId))||{};
  const bulletinMeta={province_educationnelle:settings.province_educationnelle||school.province_educationnelle||"",city:settings.city||school.city||"",commune:settings.commune||school.commune||"",school_code:settings.school_code||school.school_code||"",seal_url:school.official_seal_url||settings.seal_url||school.seal_url||"",ministry_emblem_url:settings.ministry_emblem_url||""};
  const year=getCurrentAcademicYear();
  const classOptions=classes.map(c=>'<option value="'+escapeHTML(c.id)+'">'+escapeHTML(c.name||c.class_name||"Classe")+'</option>').join("");
  const css='@page{size:A4 landscape;margin:6mm}*{box-sizing:border-box}.bulletin-paper{background:#fff;color:#172033;border:1px solid #23364d;padding:7px;font-family:Arial,Helvetica,sans-serif;font-size:8px;line-height:1.2;width:100%;max-width:1120px;min-height:680px;margin:18px auto;box-shadow:0 8px 30px rgba(0,0,0,.12)}.bulletin-head{display:grid;grid-template-columns:18% 1fr 18%;min-height:84px;border:1px solid #23364d;align-items:center;text-align:center;padding:5px 8px;gap:10px}.bulletin-flag{width:112px;height:72px;max-width:100%;margin:auto;display:block;object-fit:contain}.bulletin-seal{width:76px;height:76px;max-width:100%;margin:auto;display:block;object-fit:contain}.bulletin-ministry{font-size:12px;font-weight:700;line-height:1.35;letter-spacing:.25px}.bulletin-ministry strong{font-size:15px;display:block;margin-bottom:3px}.bulletin-id,.bulletin-province{border:1px solid #23364d;padding:5px 8px;min-height:22px}.bulletin-id{display:grid;grid-template-columns:70px 1fr}.bulletin-ident{display:grid;grid-template-columns:1fr 1.08fr;border:1px solid #23364d}.bulletin-ident>div{padding:4px 8px;border-right:1px solid #b8c4d2}.bulletin-ident p{margin:4px 0;min-height:11px}.bulletin-title{border:1px solid #23364d;background:#f2f5f8;text-align:center;padding:7px 9px;font-size:11px;font-weight:700;display:flex;justify-content:space-between;gap:8px;color:#142b45}.bulletin-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.4px;color:#172033;margin-top:5px}.bulletin-table th,.bulletin-table td{border:1px solid #64748b;text-align:center;vertical-align:middle;padding:2px 2px;height:15px;overflow:hidden}.bulletin-table th:first-child,.bulletin-table td:first-child{text-align:left}.bulletin-table .branch-name{width:18%;white-space:normal;font-weight:600}.bulletin-table .domain{background:#e8eef5;text-align:left;font-weight:700;height:17px;padding-left:6px}.bulletin-table .subdomain{background:#f4f6f8;text-align:left;font-weight:700;height:15px;padding-left:10px}.bulletin-table th:nth-child(13),.bulletin-table td:nth-child(13){border-left:2px solid #23364d}.bulletin-table .max,.bulletin-table .subtotal{font-weight:700}.bulletin-table .subtotal{background:#edf1f5}.bulletin-table .summary th{text-align:left;font-weight:700}.bulletin-table .summary td{height:18px}.bulletin-foot{border:1px solid #23364d;padding:6px 9px;min-height:72px;font-size:7.6px;margin-top:5px}.bulletin-foot p{margin:3px 0}.bulletin-sign{display:flex;justify-content:space-between;gap:18px;margin-top:10px;font-weight:700}.bulletin-actions,.bulletin-config-grid{display:flex;gap:10px;flex-wrap:wrap}.bulletin-config-grid>div{flex:1 1 180px}.bulletin-actions{margin:12px 0}@media screen and (max-width:760px){.bulletin-paper{overflow-x:auto;min-width:760px}.bulletin-head{grid-template-columns:90px 1fr 90px}.bulletin-flag{width:76px;height:50px}.bulletin-ministry{font-size:10px}.bulletin-ministry strong{font-size:12px}}@media print{html,body{background:#fff!important;margin:0!important;padding:0!important}.bulletin-paper{width:285mm;max-width:none;min-height:198mm;margin:0;padding:5mm;box-shadow:none;border:1px solid #23364d;break-inside:avoid;page-break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}.bulletin-table{font-size:7.2px}.bulletin-table th,.bulletin-table td{height:13px;padding:1.5px 2px}.bulletin-foot{min-height:0}.no-print{display:none!important}}';
  const flag='<svg class="bulletin-flag" viewBox="0 0 160 105" role="img" aria-label="Drapeau de la RDC"><rect width="160" height="105" fill="#007fff"/><path d="M-10 96L145 -5L170 14L15 115Z" fill="#f7d618"/><path d="M-5 102L151 0L164 13L8 115Z" fill="#ce1021"/><path d="M25 7L30 19L43 19L33 27L37 40L25 32L13 40L17 27L7 19L20 19Z" fill="#f7d618"/></svg>';
  const officialSealUrl=school.official_seal_url||school.seal_url||"";
  const seal=officialSealUrl?'<img class="bulletin-seal" src="'+escapeHTML(officialSealUrl)+'" alt="Sceau officiel de l’établissement">':'<div class="bulletin-seal" aria-hidden="true"></div>';
  const subjectsFor=classId=>{
    const cls=classes.find(item=>String(item.id)===String(classId))||{};
    const norm=value=>String(value||"").trim().toLocaleLowerCase("fr");
    const configured=state.bulletin_class_subjects
      .filter(x=>String(x.class_id)===String(classId))
      .sort((a,b)=>Number(a.display_order||0)-Number(b.display_order||0));
    if(configured.length){
      const grade=norm(cls.grade_level);
      const umbrellaNames=["mathématiques","sciences de la vie et de la terre","sciences physiques, technologie et tic"];
      const detailed=configured.filter(item=>!(["7eb","8eb"].includes(grade)&&umbrellaNames.includes(norm(item.subject_name))));
      return detailed.length?detailed:configured;
    }
    const catalog=state.national_program_subjects.filter(item=>
      norm(item.education_level)===norm(cls.education_level) &&
      norm(item.grade_level)===norm(cls.grade_level) &&
      (!norm(item.section)||norm(item.section)===norm(cls.section)) &&
      (!norm(item.option_name)||norm(item.option_name)===norm(cls.option_name)) &&
      (!norm(cls.curriculum_version)||!norm(item.curriculum_version)||norm(item.curriculum_version)===norm(cls.curriculum_version)) &&
      item.active!==false
    ).sort((a,b)=>Number(a.display_order||0)-Number(b.display_order||0));
    if(catalog.length)return catalog.map((item,index)=>({
      id:"catalog-"+item.id,
      subject_id:item.subject_id||null,
      subject_name:item.subject_name,
      domain_name:item.domain_name||"BRANCHES",
      subdomain_name:item.subdomain_name||"",
      display_order:item.display_order??index,
      max_work_s1:Number(item.max_work_s1||0),
      max_exam_s1:Number(item.max_exam_s1||0),
      max_work_s2:Number(item.max_work_s2||0),
      max_exam_s2:Number(item.max_exam_s2||0),
      maxima_verified:item.maxima_verified===true,
      source_title:item.source_title||"",
      source_url:item.source_url||""
    }));

    const ids=new Set(filterBySchool(state.courses)
      .filter(course=>String(course.class_id)===String(classId))
      .map(course=>String(course.subject_id)));
    return filterBySchool(state.subjects)
      .filter(subject=>ids.has(String(subject.id))||String(subject.class_id||"")===String(classId))
      .map((subject,index)=>({
        id:"auto-"+subject.id,
        subject_id:subject.id,
        subject_name:subject.name||subject.title||"Matière",
        domain_name:subject.domain_name||subject.category||"BRANCHES",
        subdomain_name:subject.subdomain_name||"",
        display_order:index,
        max_work_s1:Number(subject.max_work_s1||0),
        max_exam_s1:Number(subject.max_exam_s1||0),
        max_work_s2:Number(subject.max_work_s2||0),
        max_exam_s2:Number(subject.max_exam_s2||0)
      }));
  };
  const fmt=v=>Number(v||0).toLocaleString("fr-FR",{maximumFractionDigits:2});
  const makePaper=(student,cls,academicYear,subjects)=>{
    const grades=getVisibleGrades().filter(g=>String(g.student_id)===String(student.id)&&(!g.academic_year||String(g.academic_year)===String(academicYear)));
    const domains=new Map();let maxS1=0,maxS2=0,maxAll=0,totalS1=0,totalS2=0,totalAll=0;
    const average=arr=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:null;
    const score=g=>{const n=Number(g.score??g.note),m=Number(g.max_score||20);return Number.isFinite(n)&&m>0?n/m:null;};
    subjects.forEach(sub=>{
      const name=sub.subject_name||state.subjects.find(x=>String(x.id)===String(sub.subject_id))?.name||"Matière";
      const gs=grades.filter(g=>(sub.subject_id&&String(g.subject_id)===String(sub.subject_id))||String(getSubjectLabel(g.subject_id)||"").trim().toLocaleLowerCase("fr")===String(name).trim().toLocaleLowerCase("fr"));
      const journal=p=>gs.filter(g=>Number(g.period_number)===p&&String(g.evaluation_type||"journal").toLowerCase()!=="exam").map(score).filter(x=>x!==null);
      const exam=p=>gs.filter(g=>Number(g.period_number)===p&&String(g.evaluation_type||"").toLowerCase()==="exam").map(score).filter(x=>x!==null);
      const p1=average(journal(1)),p2=average(journal(2)),p3=average(journal(3)),p4=average(journal(4)),e1=average(exam(2)||[]),e2=average(exam(4)||[]);
      const mw1=Number(sub.max_work_s1??30),me1=Number(sub.max_exam_s1??60),mw2=Number(sub.max_work_s2??30),me2=Number(sub.max_exam_s2??60);
      const q1=p1===null?null:p1*mw1,q2=p2===null?null:p2*mw1,q3=p3===null?null:p3*mw2,q4=p4===null?null:p4*mw2;
      const w1=q1===null&&q2===null?null:(q1||0)+(q2||0),w2=q3===null&&q4===null?null:(q3||0)+(q4||0);
      const ex1=e1===null?null:e1*me1,ex2=e2===null?null:e2*me2;
      const t1=w1===null&&ex1===null?null:(w1||0)+(ex1||0),t2=w2===null&&ex2===null?null:(w2||0)+(ex2||0),tg=t1===null&&t2===null?null:(t1||0)+(t2||0);
      const domain=sub.domain_name||"BRANCHES",subdomain=sub.subdomain_name||"";
      if(!domains.has(domain))domains.set(domain,new Map());if(!domains.get(domain).has(subdomain))domains.get(domain).set(subdomain,[]);
      domains.get(domain).get(subdomain).push({name,mw1,me1,mw2,me2,q1,q2,q3,q4,w1,w2,t1,t2,tg});
      maxS1+=2*mw1+me1;maxS2+=2*mw2+me2;maxAll+=2*mw1+me1+2*mw2+me2;if(t1!==null)totalS1+=t1;if(t2!==null)totalS2+=t2;if(tg!==null)totalAll+=tg;
    });
    let rows="";
    domains.forEach((subs,domain)=>{
      rows+='<tr><th class="domain" colspan="14">'+escapeHTML(domain)+'</th></tr>';
      subs.forEach((list,subdomain)=>{
        if(subdomain)rows+='<tr><th class="subdomain" colspan="14">'+escapeHTML(subdomain)+'</th></tr>';
        let m1=0,e1=0,mt1=0,m2=0,e2=0,mt2=0,mg=0,t1=0,t2=0,tg=0,q1sum=0,q2sum=0,q3sum=0,q4sum=0;
        list.forEach(r=>{m1+=2*r.mw1;e1+=r.me1;mt1+=2*r.mw1+r.me1;m2+=2*r.mw2;e2+=r.me2;mt2+=2*r.mw2+r.me2;mg+=2*r.mw1+r.me1+2*r.mw2+r.me2;if(r.q1!==null)q1sum+=r.q1;if(r.q2!==null)q2sum+=r.q2;if(r.q3!==null)q3sum+=r.q3;if(r.q4!==null)q4sum+=r.q4;if(r.t1!==null)t1+=r.t1;if(r.t2!==null)t2+=r.t2;if(r.tg!==null)tg+=r.tg;
          const v=x=>x===null?"":fmt(x);
          rows+='<tr><td class="branch-name">'+escapeHTML(r.name)+'</td><td class="max">'+fmt(r.mw1)+'</td><td>'+v(r.q1)+'</td><td>'+v(r.q2)+'</td><td class="max">'+fmt(r.me1)+'</td><td class="max">'+v(r.t1)+'</td><td class="max">'+fmt(r.mw2)+'</td><td>'+v(r.q3)+'</td><td>'+v(r.q4)+'</td><td class="max">'+fmt(r.me2)+'</td><td class="max">'+v(r.t2)+'</td><td class="max">'+v(r.tg)+'</td><td></td><td></td></tr>';
        });
        rows+='<tr class="subtotal"><th>Sous - Total</th><td>'+fmt(m1/2)+'</td><td>'+fmt(q1sum)+'</td><td>'+fmt(q2sum)+'</td><td>'+fmt(e1)+'</td><td>'+fmt(t1)+'</td><td>'+fmt(m2/2)+'</td><td>'+fmt(q3sum)+'</td><td>'+fmt(q4sum)+'</td><td>'+fmt(e2)+'</td><td>'+fmt(t2)+'</td><td>'+fmt(mg)+'</td><td></td><td></td></tr>';
      });
    });
    const pct1=maxS1?totalS1/maxS1*100:0,pct2=maxS2?totalS2/maxS2*100:0,pct=maxAll?totalAll/maxAll*100:0;
    const sameClass=students.filter(x=>String(x.class_id)===String(cls.id));
    const assessment=state.bulletin_student_assessments.find(x=>String(x.student_id)===String(student.id)&&String(x.academic_year)===String(academicYear))||{};
    const ranking=sameClass.map(st=>{const sg=getVisibleGrades().filter(g=>String(g.student_id)===String(st.id)&&(!g.academic_year||String(g.academic_year)===String(academicYear)));let points=0,count=0;subjects.forEach(sub=>{const name=sub.subject_name||state.subjects.find(x=>String(x.id)===String(sub.subject_id))?.name||"";const list=sg.filter(g=>(sub.subject_id&&String(g.subject_id)===String(sub.subject_id))||String(getSubjectLabel(g.subject_id)||"").trim().toLocaleLowerCase("fr")===String(name).trim().toLocaleLowerCase("fr"));const vals=list.map(g=>{const n=Number(g.score??g.note),m=Number(g.max_score||20);return Number.isFinite(n)&&m>0?n/m:null;}).filter(v=>v!==null);if(vals.length){points+=vals.reduce((a,b)=>a+b,0)/vals.length;count++;}});return{id:String(st.id),ratio:count?points/count:-1};}).sort((a,b)=>b.ratio-a.ratio);
    const place=ranking.findIndex(x=>x.id===String(student.id))+1;
    const birth=student.birth_date?formatDate(student.birth_date):"";
    const gender=String(student.gender||"").toLowerCase(),sex=gender==="m"||gender==="masculin"?"M":gender==="f"||gender==="féminin"||gender==="feminin"?"F":student.gender||"";
    const schoolName=school.name||school.school_name||"",sealImage=seal,schoolSeal=bulletinMeta.seal_url?'<img src="'+escapeHTML(bulletinMeta.seal_url)+'" alt="Sceau officiel de l’école" style="max-width:75px;max-height:42px;vertical-align:middle">'+(school.official_seal_manager?'<br><small>'+escapeHTML(school.official_seal_manager)+'</small>':""):"Sceau officiel de l’Ecole";
    return '<section class="bulletin-paper"><header class="bulletin-head"><div>'+flag+'</div><div class="bulletin-ministry"><strong>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</strong><br>MINISTÈRE DE L’ÉDUCATION NATIONALE<br>ET NOUVELLE CITOYENNETÉ</div><div>'+sealImage+'</div></header>'+
      '<div class="bulletin-id"><b>N° ID.</b><span>'+escapeHTML(student.matricule||"")+'</span></div><div class="bulletin-province"><b>PROVINCE ÉDUCATIONNELLE :</b> '+escapeHTML(bulletinMeta.province_educationnelle)+'</div>'+
      '<div class="bulletin-ident"><div><p><b>VILLE :</b> '+escapeHTML(bulletinMeta.city)+'</p><p><b>COMMUNE /TER (1) :</b> '+escapeHTML(bulletinMeta.commune)+'</p><p><b>ECOLE :</b> '+escapeHTML(schoolName)+'</p><p><b>CODE :</b> '+escapeHTML(bulletinMeta.school_code)+'</p></div><div><p><b>ELEVE :</b> '+escapeHTML(getStudentLabel(student))+' <b>SEXE :</b> '+escapeHTML(sex)+'</p><p><b>NE (E) A :</b> '+escapeHTML(student.birth_place||"")+' <b>LE</b> '+escapeHTML(birth)+'</p><p><b>CLASSE :</b> '+escapeHTML(cls.name||cls.class_name||"")+'</p><p><b>N° PERM.</b> '+escapeHTML(student.permanent_number||"")+'</p></div></div>'+
      '<div class="bulletin-title"><span>BULLETIN DE '+escapeHTML(cls.name||cls.class_name||"")+'</span><span>ANNEE SCOLAIRE '+escapeHTML(academicYear)+'</span></div>'+
      '<table class="bulletin-table"><thead><tr><th rowspan="3">BRANCHES</th><th colspan="5">PREMIER SEMESTRE</th><th colspan="5">SECOND SEMESTRE</th><th rowspan="3">TOTAL<br>GENERAL</th><th colspan="2" rowspan="2">EXAMEN DE<br>REPECHAGE</th></tr><tr><th rowspan="2">MAX.</th><th colspan="2">TRAVAUX<br>JOURNAL.</th><th rowspan="2">MAX. EXAM.</th><th rowspan="2">TOTAL</th><th rowspan="2">MAX</th><th colspan="2">TRAVAUX<br>JOURNAL</th><th rowspan="2">MAX. EXAM.</th><th rowspan="2">TOTAL</th></tr><tr><th>1ère P.</th><th>2e P.</th><th>3e P.</th><th>4e P.</th><th>%</th><th>Sign. Prof.</th></tr></thead><tbody>'+rows+
      '<tr class="summary"><th>MAXIMA GENERAUX</th><td>'+fmt(subjects.reduce((a,x)=>a+Number(x.max_work_s1??30),0))+'</td><td></td><td></td><td>'+fmt(subjects.reduce((a,x)=>a+Number(x.max_exam_s1??60),0))+'</td><td>'+fmt(maxS1)+'</td><td>'+fmt(subjects.reduce((a,x)=>a+Number(x.max_work_s2??30),0))+'</td><td></td><td></td><td>'+fmt(subjects.reduce((a,x)=>a+Number(x.max_exam_s2??60),0))+'</td><td>'+fmt(maxS2)+'</td><td>'+fmt(maxAll)+'</td><td></td><td></td></tr>'+
      '<tr class="summary"><th>TOTAUX</th><td></td><td></td><td></td><td></td><td>'+fmt(totalS1)+'</td><td></td><td></td><td></td><td></td><td>'+fmt(totalS2)+'</td><td>'+fmt(totalAll)+'</td><td></td><td></td></tr>'+
      '<tr class="summary"><th>POURCENTAGE</th><td colspan="5">'+fmt(pct1)+' %</td><td colspan="5">'+fmt(pct2)+' %</td><td>'+fmt(pct)+' %</td><td colspan="2"></td></tr>'+
      '<tr class="summary"><th>PLACE / NBRE D’ELEVES</th><td colspan="11">'+(place>0?place+" / "+sameClass.length:"")+'</td><td colspan="2"></td></tr><tr class="summary"><th>APPLICATION</th><td colspan="11">'+escapeHTML(assessment.application||"")+'</td><td colspan="2"></td></tr><tr class="summary"><th>CONDUITE</th><td colspan="11">'+escapeHTML(assessment.conduct||"")+'</td><td colspan="2"></td></tr><tr class="summary"><th>SIGNATURE</th><td colspan="11"></td><td colspan="2"></td></tr></tbody></table>'+
      '<div class="bulletin-foot"><p>- PASSE (1) '+(assessment.decision==="PASSE"?"X":"")+'</p><p>- DOUBLE (1) '+(assessment.decision==="DOUBLE"?"X":"")+'</p><p>- REPÊCHAGE '+(assessment.decision==="REPECHAGE"?"X":"")+' '+escapeHTML(assessment.repechage_note||"")+'</p><p>LE....../......./20......</p><p>- L’élève ne pourra passer dans la classe supérieure s’il n’a subi avec succès un examen de repêchage en ................................................ (1)</p><p>- L’élève passe dans la classe supérieure (1)</p><p>- L’élève double la classe (1)</p><p>Fait à '+escapeHTML(bulletinMeta.city)+', le ....../......./20......</p><p>(1) Biffer la mention inutile.</p><p>Note importante : Le bulletin est sans valeur s’il est raturé ou surchargé</p><div class="bulletin-sign"><span>Signature de l’élève</span><span>'+schoolSeal+'</span><span>Chef d’Etablissement</span></div><p style="text-align:center;font-style:italic">Interdiction formelle de reproduire ce bulletin sous peine des sanctions prévues par la loi.</p></div></section>';
  };

  setContent(pageHeader("Bulletins scolaires","Modèle officiel adapté à la classe et à l’année scolaire de l’établissement.")+'<style>'+css+'</style>'+
    '<div class="card no-print" style="margin-bottom:16px"><form id="bulletin-filter-form"><div class="bulletin-config-grid"><div><label class="form-label">Classe</label><select class="app-input" id="bulletin-class" '+(personal?'disabled':'required')+'>'+(personal?'<option value="'+escapeHTML(students[0]?.class_id||"")+'">'+escapeHTML(classes.find(c=>String(c.id)===String(students[0]?.class_id))?.name||"Ma classe")+'</option>':'<option value="">1. Choisir une classe</option>'+classOptions)+'</select></div><div><label class="form-label">Rechercher un élève de cette classe</label><input class="app-input" id="bulletin-student-search" type="search" placeholder="Nom, prénom ou matricule" disabled></div><div><label class="form-label">Élève</label><select class="app-input" id="bulletin-student" disabled required><option value="">2. Choisissez un élève</option></select></div><div><label class="form-label">Année scolaire</label><input class="app-input" id="bulletin-year" value="'+escapeHTML(year)+'" '+(personal?'readonly':'')+' required></div></div><div class="bulletin-actions"><button class="btn" type="button" id="bulletin-print" disabled><i class="fa-solid fa-print"></i> Imprimer</button><button class="btn btn-primary" type="button" id="bulletin-pdf" disabled><i class="fa-solid fa-file-pdf"></i> Télécharger PDF</button> <button class="btn btn-secondary" type="button" id="bulletin-class-pdf" disabled><i class="fa-solid fa-users"></i> Tous les bulletins de la classe</button></div></form></div>'+
    '<div id="bulletin-preview"></div>');

  const classSelect=getElement("bulletin-class"),studentSelect=getElement("bulletin-student"),studentSearch=getElement("bulletin-student-search"),preview=getElement("bulletin-preview");
  const printBtn=getElement("bulletin-print"),pdfBtn=getElement("bulletin-pdf");
  let activeStudent=null,activeClass=null,activeYear=year,activeSubjects=[];
  const resetPreview=message=>{activeStudent=null;activeClass=null;activeSubjects=[];if(preview)preview.innerHTML=message?emptyState("fa-solid fa-circle-info","Sélection en cours",message):"";[printBtn,pdfBtn].forEach(button=>{if(button)button.disabled=true;});};
  const fillStudents=()=>{
    if(!studentSelect)return;
    const classId=String(classSelect?.value||"");
    const query=String(studentSearch?.value||"").trim().toLocaleLowerCase("fr");
    const list=students.filter(st=>String(st.class_id)===classId).filter(st=>(getStudentLabel(st)+" "+(st.matricule||"")).toLocaleLowerCase("fr").includes(query));
    studentSelect.innerHTML='<option value="">Choisir un élève ('+list.length+')</option>'+list.map(st=>'<option value="'+escapeHTML(st.id)+'">'+escapeHTML(getStudentLabel(st))+(st.matricule?' — '+escapeHTML(st.matricule):"")+'</option>').join("");
    studentSelect.disabled=!classId||!list.length||personal;
    if(studentSearch)studentSearch.disabled=!classId||personal;
    if(!personal)studentSelect.value="";
  };
  const showMaximaSetup=pending=>{
    if(!preview)return;
    const sourceLinks=[...new Set(pending.map(item=>item.source_url).filter(Boolean))];
    const sourceHTML=sourceLinks.map((url,index)=>'<a href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer">Consulter la source officielle '+(index+1)+'</a>').join(" · ");
    const fields=[["max_work_s1","Max. travaux S1"],["max_exam_s1","Max. examen S1"],["max_work_s2","Max. travaux S2"],["max_exam_s2","Max. examen S2"]];
    const rows=pending.map(item=>'<tr><td><strong>'+escapeHTML(item.subject_name||item.name||"Branche")+'</strong><small style="display:block;color:#64748b">'+escapeHTML(item.domain_name||"")+(item.subdomain_name?" · "+escapeHTML(item.subdomain_name):"")+'</small></td>'+fields.map(([key,label])=>'<td><label class="sr-only">'+label+'</label><input class="app-input" style="min-width:92px;padding:8px" type="number" min="0.01" step="0.01" required data-maxima-subject="'+escapeHTML(item.id)+'" data-maxima-field="'+key+'" value="'+(Number(item[key])>0?escapeHTML(item[key]):"")+'" placeholder="À définir"></td>').join("")+'</tr>').join("");
    preview.innerHTML='<section class="card" style="background:#fff;color:#172033;border:1px solid #cbd5e1"><div style="border-left:4px solid #d97706;padding:10px 14px;background:#fff7ed;margin-bottom:14px"><h3 style="margin:0 0 5px;color:#92400e">Programme chargé — barèmes à confirmer</h3><p style="margin:0;color:#78350f;font-size:13px">Les matières officielles sont disponibles, mais le programme consulté ne fixe pas les maxima de cotation du bulletin. Pour éviter des totaux faux, aucun bulletin ne sera calculé avant la confirmation des quatre maxima par branche.</p></div><p style="font-size:13px;margin-bottom:10px"><strong>'+pending.length+' branche(s)</strong> attendent leur barème. La direction peut saisir les maxima utilisés par l’établissement, à partir du document de cotation validé.</p>'+(sourceHTML?'<p style="font-size:12px;margin-bottom:12px">'+sourceHTML+'</p>':"")+(canConfigure?'<form id="bulletin-maxima-form"><div class="table-container" style="border-color:#cbd5e1"><table style="min-width:780px;background:#fff;color:#172033"><thead><tr><th>Branche</th>'+fields.map(([key,label])=>'<th>'+label+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div><button class="btn btn-primary" type="submit" style="margin-top:14px">Enregistrer les barèmes</button></form>':'<p style="font-size:13px;color:#64748b">Demandez à la direction ou au secrétariat de confirmer les maxima avant l’impression.</p>')+'</section>';
    [printBtn,pdfBtn].forEach(button=>{if(button)button.disabled=true;});
    const form=getElement("bulletin-maxima-form");
    form?.addEventListener("submit",async event=>{
      event.preventDefault();
      const submit=form.querySelector('button[type="submit"]');
      if(submit){submit.disabled=true;submit.textContent="Enregistrement…";}
      try{
        const values=new Map();
        form.querySelectorAll("[data-maxima-subject]").forEach(input=>{
          const id=String(input.dataset.maximaSubject),field=String(input.dataset.maximaField);
          if(!values.has(id))values.set(id,{});
          values.get(id)[field]=Number(String(input.value||"").replace(",","."));
        });
        const updates=pending.map(item=>{
          const value=values.get(String(item.id))||{};
          for(const [key] of fields){if(!Number.isFinite(value[key])||value[key]<=0)throw new Error("Complétez les quatre maxima pour "+(item.subject_name||"chaque branche")+".");}
          const payload={...value,maxima_verified:true};
          if(String(item.id).startsWith("catalog-")){
            return getSupabase().from("bulletin_class_subjects").insert({school_id:schoolId,class_id:activeClass.id,subject_id:item.subject_id||null,subject_name:item.subject_name,domain_name:item.domain_name||"BRANCHES",subdomain_name:item.subdomain_name||"",display_order:Number(item.display_order||0),...payload});
          }
          return getSupabase().from("bulletin_class_subjects").update(payload).eq("id",item.id).eq("school_id",schoolId);
        });
        const results=await Promise.all(updates);
        const failed=results.find(result=>result.error);
        if(failed)throw failed.error;
        await loadData();
        activeSubjects=subjectsFor(activeClass.id);
        build();
      }catch(error){
        alert("Impossible d’enregistrer les barèmes : "+(error.message||error));
        if(submit){submit.disabled=false;submit.textContent="Enregistrer les barèmes";}
      }
    });
  };
  const build=()=>{
    const classId=String(classSelect?.value||students[0]?.class_id||""),studentId=String(personal?students[0]?.id:studentSelect?.value||"");
    activeStudent=students.find(st=>String(st.id)===studentId)||null;activeClass=classes.find(cl=>String(cl.id)===classId)||null;activeYear=String(getElement("bulletin-year")?.value||year).trim();
    if(!activeStudent||!activeClass||String(activeStudent.class_id)!==String(activeClass.id)){resetPreview("Choisissez une classe puis un élève de cette classe.");return;}
    activeSubjects=subjectsFor(activeClass.id);
    if(!activeSubjects.length){resetPreview("Le programme de cette classe doit être configuré avant de générer le bulletin.");if(preview)preview.innerHTML=emptyState("fa-solid fa-book","Programme non configuré","Aucune branche n’est encore associée à cette classe.");return;}
    const pending=activeSubjects.filter(item=>item.maxima_verified===false||["max_work_s1","max_exam_s1","max_work_s2","max_exam_s2"].some(key=>!(Number(item[key])>0)));
    if(pending.length){showMaximaSetup(pending);return;}
    preview.innerHTML=makePaper(activeStudent,activeClass,activeYear,activeSubjects);[printBtn,pdfBtn].forEach(button=>{if(button)button.disabled=false;});
  };
  const classPdfBtn=getElement("bulletin-class-pdf");
  if(personal || isTeacher()) classPdfBtn?.remove();
  if(classSelect&&!personal)classSelect.addEventListener("change",()=>{if(studentSearch)studentSearch.value="";fillStudents();resetPreview("Choisissez maintenant un élève de cette classe.");if(classPdfBtn)classPdfBtn.disabled=!classSelect.value;});
  classPdfBtn?.addEventListener("click",()=>{
    const classId=String(classSelect?.value||"");
    const cls=classes.find(x=>String(x.id)===classId);
    if(!cls)return;
    const subjects=subjectsFor(classId);
    const pending=subjects.filter(item=>item.maxima_verified===false||["max_work_s1","max_exam_s1","max_work_s2","max_exam_s2"].some(key=>!(Number(item[key])>0)));
    if(!subjects.length){alert("Le programme de cette classe n'est pas configuré.");return;}
    if(pending.length){alert("Confirmez les maxima de toutes les branches avant de générer les bulletins.");return;}
    const classStudents=students.filter(st=>String(st.class_id)===classId);
    if(!classStudents.length){alert("Aucun élève dans cette classe.");return;}
    const yearValue=String(getElement("bulletin-year")?.value||year).trim();
    const docs=classStudents.map(st=>makePaper(st,cls,yearValue,subjects)).join("");
    const w=window.open("","_blank");
    if(!w){alert("Autorisez les fenêtres contextuelles pour imprimer les bulletins.");return;}
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Bulletins de classe</title><style>'+css+'@media print{.bulletin-paper{break-after:page;page-break-after:always}.bulletin-paper:last-child{break-after:auto;page-break-after:auto}}</style></head><body>'+docs+'<script>window.onload=()=>window.print()<\\/script></body></html>');
    w.document.close();
  });
  if(studentSearch&&!personal)studentSearch.addEventListener("input",()=>{fillStudents();resetPreview("Sélectionnez l’élève dans la liste filtrée.");});
  if(studentSelect&&!personal)studentSelect.addEventListener("change",()=>{if(studentSelect.value)build();else resetPreview("Choisissez un élève pour afficher son bulletin.");});
  getElement("bulletin-filter-form")?.addEventListener("submit",event=>event.preventDefault());
  if(personal&&students.length){fillStudents();build();}
  getElement("bulletin-year")?.addEventListener("change",()=>{if(activeStudent)build();});
  printBtn?.addEventListener("click",()=>{if(!activeStudent)return;const w=window.open("","_blank");if(!w){alert("Autorisez les fenêtres contextuelles pour imprimer le bulletin.");return;}w.document.write('<!doctype html><html><head><meta charset="utf-8"><style>'+css+'</style></head><body>'+makePaper(activeStudent,activeClass,activeYear,activeSubjects)+'<script>window.onload=()=>window.print()<\\/script></body></html>');w.document.close();});
  pdfBtn?.addEventListener("click",()=>printBtn?.click());
  const assessmentClass=getElement("bulletin-assessment-class"),assessmentStudent=getElement("bulletin-assessment-student");
  assessmentClass?.addEventListener("change",()=>{const list=students.filter(st=>String(st.class_id)===String(assessmentClass.value));if(assessmentStudent){assessmentStudent.innerHTML='<option value="">Choisir un élève ('+list.length+')</option>'+list.map(st=>'<option value="'+escapeHTML(st.id)+'">'+escapeHTML(getStudentLabel(st))+'</option>').join("");assessmentStudent.disabled=!list.length;}});
  const assessmentForm=getElement("bulletin-assessment-form");
  assessmentForm?.addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(assessmentForm);const payload={school_id:schoolId,student_id:String(d.get("student_id")),academic_year:String(d.get("academic_year")),application:String(d.get("application")||"").trim(),conduct:String(d.get("conduct")||"").trim(),decision:String(d.get("decision")||"").trim(),repechage_note:String(d.get("repechage_note")||"").trim(),updated_at:new Date().toISOString()};try{const result=await getSupabase().from("bulletin_student_assessments").upsert(payload,{onConflict:"student_id,academic_year"});if(result.error)throw result.error;await loadData();renderBulletins();alert("Appréciations enregistrées.");}catch(err){alert("Erreur : "+(err.message||err));}});
  const schoolForm=getElement("bulletin-school-form");
  schoolForm?.addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(schoolForm),yr=String(d.get("year")||"").trim();try{const up=await getSupabase().from("bulletin_school_settings").upsert({school_id:schoolId,current_academic_year:yr,province_educationnelle:String(d.get("province")||"").trim(),city:String(d.get("city")||"").trim(),commune:String(d.get("commune")||"").trim(),school_code:String(d.get("code")||"").trim(),seal_url:String(d.get("seal_url")||"").trim()||null,ministry_emblem_url:String(d.get("ministry_emblem_url")||"").trim()||null,updated_at:new Date().toISOString()},{onConflict:"school_id"});if(up.error)throw up.error;await loadData();renderBulletins();alert("Paramètres de l’établissement enregistrés.");}catch(err){alert("Erreur : "+(err.message||err));}});
  const subjectForm=getElement("bulletin-subject-form");
  subjectForm?.addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(subjectForm);const classId=String(d.get("class_id"));const payload={school_id:schoolId,class_id:classId,subject_id:String(d.get("subject_id")||"").trim()||null,subject_name:String(d.get("subject_name")).trim(),domain_name:String(d.get("domain_name")).trim(),subdomain_name:String(d.get("subdomain_name")||"").trim(),max_work_s1:Number(d.get("max_work_s1")),max_exam_s1:Number(d.get("max_exam_s1")),max_work_s2:Number(d.get("max_work_s2")),max_exam_s2:Number(d.get("max_exam_s2")),display_order:state.bulletin_class_subjects.filter(x=>String(x.class_id)===classId).length};try{const ins=await getSupabase().from("bulletin_class_subjects").insert(payload);if(ins.error)throw ins.error;await loadData();renderBulletins();alert("Branche ajoutée au programme de la classe.");}catch(err){alert("Erreur : "+(err.message||err));}});
}

function renderUsers() {
  if (!isAdmin()) {
    setContent(emptyState("fa-solid fa-lock","Accès réservé","Seul l'administrateur peut gérer les comptes."));
    return;
  }

  const profiles = filterBySchool(state.profiles);
  const accountClasses = filterBySchool(state.classes);
  const roleLabels = {
    admin: "Administrateur",
    direction: "Direction",
    secretariat: "Secrétariat",
    teacher: "Enseignant",
    student: "Élève",
    parent: "Parent",
    gestion: "Comptabilité"
  };

  setContent(`
    ${pageHeader("Comptes utilisateurs","Créer les accès individuels de chaque membre de l’établissement.")}
    <div class="card" style="margin-bottom:18px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Créer un compte</h3>
      <form id="user-account-form">
        <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">
          <div><label class="form-label" for="account-first-name">Prénom</label><input class="app-input" id="account-first-name" name="first_name" required maxlength="100"></div>
          <div><label class="form-label" for="account-last-name">Nom</label><input class="app-input" id="account-last-name" name="last_name" required maxlength="100"></div>
          <div><label class="form-label" for="account-email">Adresse e-mail</label><input class="app-input" id="account-email" name="email" type="email" required maxlength="180"></div>
          <div><label class="form-label" for="account-role">Rôle</label><select class="app-input" id="account-role" name="role" required>
            <option value="direction">Direction</option><option value="secretariat">Secrétariat</option><option value="teacher">Enseignant</option><option value="student">Élève</option><option value="parent">Parent</option><option value="gestion">Comptabilité</option><option value="admin">Administrateur</option>
          </select></div>
          <div id="account-student-link" style="grid-column:1/-1;display:none">
            <label class="form-label" for="account-student-class">Classe</label>
            <select class="app-input" id="account-student-class"><option value="">Choisir une classe</option>${accountClasses.map(cls => `<option value="${escapeHTML(cls.id)}">${escapeHTML(cls.name || cls.class_name || "Classe")}</option>`).join("")}</select>
            <label class="form-label" for="account-student-search" style="margin-top:10px">Rechercher un élève</label>
            <input class="app-input" id="account-student-search" type="search" placeholder="Nom ou matricule" disabled>
            <label class="form-label" for="account-student-ids" style="margin-top:10px">Élève(s) à associer</label>
            <select class="app-input" id="account-student-ids" name="linked_student_ids" multiple size="5" disabled></select>
            <small style="color:var(--muted)">Pour un compte élève, sélectionnez un seul élève. Pour un parent, vous pouvez changer de classe et sélectionner plusieurs enfants.</small>
          </div>
          <div id="account-teacher-link" style="grid-column:1/-1;display:none"><label class="form-label" for="account-teacher-id">Associer à la fiche enseignant</label><select class="app-input" id="account-teacher-id" name="linked_teacher_id"><option value="">Choisir un enseignant</option>${filterBySchool(state.teachers).map(teacher => `<option value="${escapeHTML(teacher.id)}">${escapeHTML([teacher.first_name,teacher.last_name].filter(Boolean).join(" ") || teacher.email || "Enseignant")}</option>`).join("")}</select></div>
          <div style="grid-column:1/-1"><label class="form-label" for="account-password">Mot de passe provisoire (8 caractères minimum)</label><input class="app-input" id="account-password" name="password" type="password" minlength="8" required autocomplete="new-password"></div>
        </div>
        <p id="user-account-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
        <p id="user-account-success" role="status" style="display:none;color:#24d18b;margin-top:10px"></p>
        <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-user-plus"></i> Créer le compte</button>
      </form>
      <p style="font-size:12px;color:var(--muted);margin-top:12px">La création utilise une fonction sécurisée côté serveur. Ne placez jamais la clé service_role dans le site web.</p>
    </div>
    <div class="card">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Comptes existants (${profiles.length})</h3>
      ${profiles.length ? `
        <div class="table-container"><table>
          <thead><tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Matricule</th></tr></thead>
          <tbody>${profiles.map(profile => {
            const fullName = [profile.first_name,profile.last_name].filter(Boolean).join(" ") || profile.email || "Utilisateur";
            const role = normalizeRole(profile.role);
            return `<tr><td>${escapeHTML(fullName)}</td><td>${escapeHTML(profile.email || "—")}</td><td>${escapeHTML(roleLabels[role] || profile.role || "—")}</td><td>${escapeHTML(profile.matricule || "—")}</td></tr>`;
          }).join("")}</tbody>
        </table></div>
      ` : emptyState("fa-solid fa-users","Aucun compte listé","Les profils autorisés apparaîtront ici.")}
    </div>
  `);

  const form = getElement("user-account-form");
  const roleSelect = getElement("account-role");
  const studentLink = getElement("account-student-link");
  const teacherLink = getElement("account-teacher-link");
  const studentClassSelect = getElement("account-student-class");
  const studentSearchInput = getElement("account-student-search");
  const linkedStudentsSelect = getElement("account-student-ids");
  const selectedStudentIds = new Set();
  const rememberLinkedStudents = () => {
    Array.from(linkedStudentsSelect?.selectedOptions || []).forEach(option => selectedStudentIds.add(String(option.value)));
  };
  const fillAccountStudents = () => {
    if (!linkedStudentsSelect) return;
    rememberLinkedStudents();
    const classId = String(studentClassSelect?.value || "");
    const query = String(studentSearchInput?.value || "").trim().toLocaleLowerCase("fr");
    const matches = filterBySchool(state.students).filter(student => String(student.class_id) === classId)
      .filter(student => (getStudentLabel(student) + " " + (student.matricule || "")).toLocaleLowerCase("fr").includes(query));
    linkedStudentsSelect.innerHTML = matches.map(student => {
      const id = String(student.id);
      return '<option value="' + escapeHTML(id) + '"' + (selectedStudentIds.has(id) ? " selected" : "") + '>' + escapeHTML(getStudentLabel(student)) + (student.matricule ? " — " + escapeHTML(student.matricule) : "") + '</option>';
    }).join("");
    linkedStudentsSelect.disabled = !classId || !matches.length;
    if (studentSearchInput) studentSearchInput.disabled = !classId;
  };
  const refreshLinkFields = () => {
    const role = normalizeRole(roleSelect?.value);
    if (studentLink) studentLink.style.display = role === "student" || role === "parent" ? "block" : "none";
    if (teacherLink) teacherLink.style.display = role === "teacher" ? "block" : "none";
  };
  studentClassSelect?.addEventListener("change", fillAccountStudents);
  studentSearchInput?.addEventListener("input", fillAccountStudents);
  linkedStudentsSelect?.addEventListener("change", rememberLinkedStudents);
  if (roleSelect) roleSelect.addEventListener("change", refreshLinkFields);
  refreshLinkFields();

  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      first_name: String(data.get("first_name") || "").trim(),
      last_name: String(data.get("last_name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      role: String(data.get("role") || "").trim(),
      password: String(data.get("password") || ""),
      linked_student_ids: data.getAll("linked_student_ids").map(value => String(value)).filter(Boolean),
      linked_teacher_id: String(data.get("linked_teacher_id") || "").trim()
    };
    const errorBox = getElement("user-account-error");
    const successBox = getElement("user-account-success");
    if (errorBox) errorBox.style.display = "none";
    if (successBox) successBox.style.display = "none";

    if (!payload.first_name || !payload.last_name || !payload.email || payload.password.length < 8) {
      if (errorBox) {
        errorBox.textContent = "Complétez tous les champs et utilisez un mot de passe d'au moins 8 caractères.";
        errorBox.style.display = "block";
      }
      return;
    }

    try {
      const { data: result, error } = await getSupabase().functions.invoke("admin-create-user", { body: payload });
      if (error) throw error;
      if (result?.error) throw new Error(result.error);
      if (successBox) {
        successBox.textContent = "Compte créé. Communiquez les identifiants à la personne concernée de manière privée.";
        successBox.style.display = "block";
      }
      form.reset();
      await loadData();
      renderUsers();
    } catch (error) {
      console.error("Erreur création compte :", error);
      if (errorBox) {
        errorBox.textContent = error.message || "La fonction admin-create-user n'est pas encore déployée ou la création a échoué.";
        errorBox.style.display = "block";
      }
    }
  });
}

/* =========================================================
   COURS
   ========================================================= */

function renderCourses() {
  const canManage = isAdmin() || isDirection() || isSecretariat();
  const assignments = filterBySchool(state.teacher_class_subjects);
  const classes = filterBySchool(state.classes);
  const subjects = filterBySchool(state.subjects);
  const teachers = filterBySchool(state.teachers);
  const visibleAssignments = isTeacher()
    ? assignments.filter(item => String(item.teacher_id) === String(getTeacherAssignments().teacherId))
    : assignments;

  const classOptions = classes.map(cls =>
    `<option value="${escapeHTML(cls.id)}">${escapeHTML(cls.name || cls.class_name || "Classe")}</option>`
  ).join("");
  const subjectOptions = subjects.map(subject =>
    `<option value="${escapeHTML(subject.id)}">${escapeHTML(subject.name || subject.title || "Matière")}</option>`
  ).join("");
  const teacherOptions = teachers.map(teacher => {
    const label = [teacher.first_name, teacher.last_name].filter(Boolean).join(" ") || teacher.email || "Enseignant";
    return `<option value="${escapeHTML(teacher.id)}">${escapeHTML(label)}</option>`;
  }).join("");

  setContent(`
    ${pageHeader("Cours et attributions","Organisation des matières et affectation des enseignants.")}

    ${canManage ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:8px">Attribuer une matière à un enseignant</h3>
        <p style="color:var(--muted);font-size:12px;margin-bottom:14px">Choisissez la classe, la matière du programme et l'enseignant. L'enseignant pourra ensuite saisir et corriger directement les points de cette matière.</p>
        ${classes.length && subjects.length && teachers.length ? `
          <form id="teacher-subject-assignment-form">
            <div class="form-grid">
              <div><label class="form-label">Classe</label><select class="app-input" name="class_id" required><option value="">Choisir une classe</option>${classOptions}</select></div>
              <div><label class="form-label">Matière</label><select class="app-input" name="subject_id" required><option value="">Choisir une matière</option>${subjectOptions}</select></div>
              <div><label class="form-label">Enseignant</label><select class="app-input" name="teacher_id" required><option value="">Choisir un enseignant</option>${teacherOptions}</select></div>
            </div>
            <p id="teacher-subject-assignment-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
            <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-user-check"></i> Enregistrer l'attribution</button>
          </form>
        ` : `<p style="color:var(--muted)">Créez d'abord une classe, ses matières et les fiches des enseignants.</p>`}
      </div>
    ` : ""}

    <div class="card" style="margin-bottom:18px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Programme automatique des classes</h3>
      ${classes.length ? classes.map(cls => {
        const programItems = state.bulletin_class_subjects
          .filter(item => String(item.class_id) === String(cls.id))
          .sort((a,b) => Number(a.display_order || 0) - Number(b.display_order || 0));
        return `
          <div style="padding:12px 0;border-bottom:1px solid var(--border)">
            <strong>${escapeHTML(cls.name || cls.class_name || "Classe")}</strong>
            <p style="color:var(--muted);font-size:12px;margin:5px 0 8px">${programItems.length} matière(s) chargée(s) automatiquement</p>
            ${programItems.length
              ? `<div style="display:flex;gap:7px;flex-wrap:wrap">${programItems.map(item => `<span class="badge">${escapeHTML(item.subject_name)}</span>`).join("")}</div>`
              : `<span style="color:var(--muted);font-size:12px">Aucun cours synchronisé. Vérifiez les paramètres pédagogiques de cette classe et le catalogue national.</span>`}
          </div>`;
      }).join("") : emptyState("fa-solid fa-school","Aucune classe","Créez une classe pour charger son programme.") }
    </div>

    <div class="card" style="margin-bottom:18px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Matières attribuées (${visibleAssignments.length})</h3>
      ${visibleAssignments.length ? `
        <div class="table-container"><table>
          <thead><tr><th>Classe</th><th>Matière</th><th>Enseignant</th>${canManage ? "<th>Action</th>" : ""}</tr></thead>
          <tbody>${visibleAssignments.map(item => {
            const cls = classes.find(row => String(row.id) === String(item.class_id));
            const subject = subjects.find(row => String(row.id) === String(item.subject_id));
            const teacher = teachers.find(row => String(row.id) === String(item.teacher_id));
            const teacherName = [teacher?.first_name, teacher?.last_name].filter(Boolean).join(" ") || teacher?.email || "Enseignant";
            return `<tr>
              <td>${escapeHTML(cls?.name || cls?.class_name || "Classe")}</td>
              <td>${escapeHTML(subject?.name || subject?.title || "Matière")}</td>
              <td>${escapeHTML(teacherName)}</td>
              ${canManage ? `<td><button class="btn btn-danger" type="button" data-delete-teacher-assignment="${escapeHTML(item.id)}">Retirer</button></td>` : ""}
            </tr>`;
          }).join("")}</tbody>
        </table></div>
      ` : emptyState("fa-solid fa-user-check","Aucune attribution","Les matières affectées aux enseignants apparaîtront ici.")}
    </div>

    <div class="card">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Autres cours et contenus pédagogiques</h3>
      ${filterBySchool(state.courses).length ? `
        <div class="cards-grid">${filterBySchool(state.courses).map(course => `
          <div class="card">
            <div class="stat-icon"><i class="fa-solid fa-book-open"></i></div>
            <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px;margin-bottom:7px">${escapeHTML(course.title || course.name || "Cours")}</h3>
            <p style="color:var(--muted);font-size:13px;line-height:1.5">${escapeHTML(course.description || "Aucune description disponible.")}</p>
          </div>
        `).join("")}</div>
      ` : emptyState("fa-solid fa-book-open","Aucun contenu pédagogique","Les attributions académiques sont gérées dans la section ci-dessus.")}
    </div>
  `);

  const form = getElement("teacher-subject-assignment-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveTeacherSubjectAssignment(form);
  });
  document.querySelectorAll("[data-delete-teacher-assignment]").forEach(button => {
    button.addEventListener("click", () => deleteTeacherSubjectAssignment(button.dataset.deleteTeacherAssignment));
  });
}

async function saveTeacherSubjectAssignment(form) {
  if (!(isAdmin() || isDirection() || isSecretariat())) return;
  const data = new FormData(form);
  const classId = String(data.get("class_id") || "").trim();
  const subjectId = String(data.get("subject_id") || "").trim();
  const teacherId = String(data.get("teacher_id") || "").trim();
  const errorBox = getElement("teacher-subject-assignment-error");
  const schoolId = getCurrentSchoolId();

  if (!classId || !subjectId || !teacherId || !schoolId) {
    if (errorBox) {
      errorBox.textContent = "Sélectionnez une classe, une matière, un enseignant et vérifiez l'établissement actif.";
      errorBox.style.display = "block";
    }
    return;
  }

  const programForClass = state.bulletin_class_subjects.filter(item => String(item.class_id) === classId);
  if (programForClass.length && !programForClass.some(item => String(item.subject_id) === subjectId)) {
    if (errorBox) {
      errorBox.textContent = "Cette matière ne figure pas dans le programme enregistré pour cette classe.";
      errorBox.style.display = "block";
    }
    return;
  }

  try {
    const { error } = await getSupabase().from("teacher_class_subjects").insert({
      school_id: schoolId,
      class_id: classId,
      subject_id: subjectId,
      teacher_id: teacherId
    });
    if (error) throw error;
    await loadData();
    renderCourses();
  } catch (error) {
    console.error("Erreur attribution enseignant :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer cette attribution.";
      errorBox.style.display = "block";
    }
  }
}

async function deleteTeacherSubjectAssignment(assignmentId) {
  if (!(isAdmin() || isDirection() || isSecretariat())) return;
  try {
    const { error } = await getSupabase().from("teacher_class_subjects").delete().eq("id", assignmentId);
    if (error) throw error;
    await loadData();
    renderCourses();
  } catch (error) {
    console.error("Erreur retrait attribution :", error);
    window.alert(error.message || "Impossible de retirer cette attribution.");
  }
}

/* =========================================================
   PRÉSENCES
   ========================================================= */

function canRecordAttendance() {
  return isAdmin() || isDirection() || isSecretariat() || isTeacher();
}

function renderAttendance() {
  const personalView = isStudent() || isParent();
  const assignment = isTeacher() ? getTeacherAssignments() : null;
  const students = isTeacher()
    ? getVisibleStudents().filter(student => assignment.classIds.has(String(student.class_id)))
    : getVisibleStudents();
  const classes = filterBySchool(state.classes).filter(cls => !isTeacher() || assignment.classIds.has(String(cls.id)));
  const classOptions = classes.map(cls => '<option value="' + escapeHTML(cls.id) + '">' + escapeHTML(cls.name || cls.class_name || "Classe") + '</option>').join("");
  const visibleStudentIds = new Set(students.map(student => String(student.id)));
  const attendance = filterBySchool(state.attendance).filter(item =>
    !personalView || visibleStudentIds.has(String(item.student_id || ""))
  );
  const today = new Date();
  const todayValue = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  setContent(`
    ${pageHeader("Présences","Suivi des présences et absences.")}
    ${canRecordAttendance() ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="margin:0 0 14px;font-family:'Space Grotesk',sans-serif">Enregistrer une présence</h3>
        ${students.length ? `
          <form id="attendance-form">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">
              <div><label class="form-label" for="attendance-class">Classe</label><select class="app-input" id="attendance-class" required><option value="">1. Choisir une classe</option>${classOptions}</select></div>
              <div><label class="form-label" for="attendance-student-search">Rechercher l'élève</label><input class="app-input" id="attendance-student-search" type="search" placeholder="Nom ou matricule" disabled></div>
              <div><label class="form-label" for="attendance-student">Élève</label><select class="app-input" id="attendance-student" name="student_id" required disabled><option value="">2. Choisir un élève</option></select></div>
              <div>
                <label class="form-label" for="attendance-date">Date</label>
                <input class="app-input" id="attendance-date" type="date" name="date" value="${todayValue}" required>
              </div>
              <div>
                <label class="form-label" for="attendance-status">Statut</label>
                <select class="app-input" id="attendance-status" name="status" required>
                  <option value="present">Présent</option>
                  <option value="absent">Absent</option>
                  <option value="late">En retard</option>
                  <option value="justified">Absence justifiée</option>
                </select>
              </div>
            </div>
            <div style="margin-top:12px">
              <label class="form-label" for="attendance-note">Observation (facultatif)</label>
              <textarea class="app-input" id="attendance-note" name="note" rows="2" placeholder="Ajouter une observation..."></textarea>
            </div>
            <p id="attendance-form-error" role="alert" style="display:none;color:var(--danger,#dc2626);margin-top:10px"></p>
            <button class="btn btn-primary" type="submit" style="margin-top:12px">
              <i class="fa-solid fa-check"></i> Enregistrer
            </button>
          </form>
        ` : `
          <p style="color:var(--muted)">Ajoute d'abord des élèves pour pouvoir enregistrer leurs présences.</p>
        `}
      </div>
    ` : ""}
    <div class="card">
      <h3 style="margin:0 0 14px;font-family:'Space Grotesk',sans-serif">Historique des présences</h3>
      ${
        attendance.length ? `
          <div class="table-container">
            <table>
              <thead><tr><th>Élève</th><th>Date</th><th>Statut</th><th>Observation</th></tr></thead>
              <tbody>
                ${attendance.slice().sort((a,b) => String(b.date || b.created_at || "").localeCompare(String(a.date || a.created_at || ""))).map(item => {
                  const student = students.find(s => String(s.id) === String(item.student_id));
                  const studentLabel = item.student_name || (student ? [student.first_name,student.last_name].filter(Boolean).join(" ") || student.name : null) || item.student_id || "—";
                  const status = String(item.status || item.statut || "").toLowerCase();
                  const badge = status.includes("present") ? "badge badge-success" : status.includes("abs") ? "badge badge-danger" : "badge badge-warning";
                  const statusLabel = ({present:"Présent",absent:"Absent",late:"En retard",justified:"Absence justifiée"})[status] || item.status || item.statut || "—";
                  return `
                    <tr>
                      <td>${escapeHTML(studentLabel)}</td>
                      <td>${formatDate(item.date || item.created_at)}</td>
                      <td><span class="${badge}">${escapeHTML(statusLabel)}</span></td>
                      <td>${escapeHTML(item.note || item.observation || "—")}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        ` : emptyState("fa-solid fa-calendar-check","Aucune présence","Les enregistrements apparaîtront ici.")
      }
    </div>
  `);

  const classSelect = getElement("attendance-class");
  const studentSelect = getElement("attendance-student");
  const studentSearch = getElement("attendance-student-search");
  const fillAttendanceStudents = () => {
    if (!studentSelect) return;
    const classId = String(classSelect?.value || "");
    const query = String(studentSearch?.value || "").trim().toLocaleLowerCase("fr");
    const list = students.filter(student => String(student.class_id) === classId)
      .filter(student => (getStudentLabel(student) + " " + (student.matricule || "")).toLocaleLowerCase("fr").includes(query));
    studentSelect.innerHTML = '<option value="">Choisir un élève (' + list.length + ')</option>' +
      list.map(student => '<option value="' + escapeHTML(student.id) + '">' + escapeHTML(getStudentLabel(student)) + '</option>').join("");
    studentSelect.disabled = !classId || !list.length;
    if (studentSearch) studentSearch.disabled = !classId;
  };
  classSelect?.addEventListener("change", () => { if (studentSearch) studentSearch.value = ""; fillAttendanceStudents(); });
  studentSearch?.addEventListener("input", fillAttendanceStudents);

  const form = getElement("attendance-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveAttendance(form);
  });
}

async function saveAttendance(form) {
  if (!canRecordAttendance()) return;
  const data = new FormData(form);
  const studentId = String(data.get("student_id") || "").trim();
  const date = String(data.get("date") || "").trim();
  const status = String(data.get("status") || "").trim();
  const note = String(data.get("note") || "").trim();
  const errorBox = getElement("attendance-form-error");

  if (!studentId || !date || !status) {
    if (errorBox) {
      errorBox.textContent = "Sélectionne un élève, une date et un statut.";
      errorBox.style.display = "block";
    }
    return;
  }

  const student = getVisibleStudents().find(item => String(item.id) === studentId);
  const payload = {
    student_id: studentId,
    class_id: student?.class_id || null,
    date,
    status,
    note: note || null,
    recorded_by: currentProfile?.id || currentUser?.id || null
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const { error } = await getSupabase().from("attendance").insert(payload);
    if (error) throw error;
    await loadData();
    renderAttendance();
  } catch (error) {
    console.error("Erreur enregistrement présence :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer cette présence.";
      errorBox.style.display = "block";
    }
  }
}

/* =========================================================
   DOCUMENTS
   ========================================================= */

function renderDocuments() {
  const documents =
    filterBySchool(
      state.documents
    );

  setContent(`
    ${pageHeader(
      "Documents",
      "Documents scolaires et administratifs."
    )}

    <div class="cards-grid">

      ${
        documents.length
          ? documents
              .map(document => `
                <div class="card">

                  <div style="
                    display:flex;
                    align-items:center;
                    gap:13px;
                  ">

                    <div class="stat-icon">
                      <i class="fa-solid fa-file-lines"></i>
                    </div>

                    <div>

                      <div style="
                        font-weight:700;
                        font-size:14px;
                      ">
                        ${escapeHTML(
                          document.title ||
                          document.name ||
                          "Document"
                        )}
                      </div>

                      <div style="
                        color:var(--muted);
                        font-size:11px;
                        margin-top:3px;
                      ">
                        ${formatDate(
                          document.created_at
                        )}
                      </div>

                    </div>

                  </div>

                  ${
                    document.url ||
                    document.file_url
                      ? `
                        <a
                          href="${escapeHTML(
                            document.url ||
                            document.file_url
                          )}"
                          target="_blank"
                          rel="noopener"
                          class="btn"
                          style="margin-top:15px;"
                        >
                          <i class="fa-solid fa-arrow-up-right-from-square"></i>
                          Ouvrir
                        </a>
                      `
                      : ""
                  }

                </div>
              `)
              .join("")
          : `
            <div
              class="card"
              style="grid-column:1/-1"
            >
              ${emptyState(
                "fa-solid fa-file-lines",
                "Aucun document",
                "Aucun document n'est actuellement disponible."
              )}
            </div>
          `
      }

    </div>
  `);
}

/* =========================================================
   CALENDRIER
   ========================================================= */

function renderCalendar() {
  const events =
    filterBySchool(
      state.events
    );

  setContent(`
    ${pageHeader(
      "Calendrier",
      "Événements et activités scolaires."
    )}

    <div class="cards-grid">

      ${
        events.length
          ? events
              .map(event => `
                <div class="card">

                  <div class="stat-icon">
                    <i class="fa-solid fa-calendar-days"></i>
                  </div>

                  <h3 style="
                    font-family:'Space Grotesk',sans-serif;
                    font-size:17px;
                    margin-bottom:7px;
                  ">
                    ${escapeHTML(
                      event.title ||
                      event.name ||
                      "Événement"
                    )}
                  </h3>

                  <div style="
                    color:var(--muted);
                    font-size:12px;
                    margin-bottom:10px;
                  ">
                    ${formatDate(
                      event.start_date ||
                      event.date ||
                      event.created_at
                    )}
                  </div>

                  <p style="
                    color:var(--muted);
                    font-size:13px;
                    line-height:1.5;
                  ">
                    ${escapeHTML(
                      event.description ||
                      "Aucune description."
                    )}
                  </p>

                </div>
              `)
              .join("")
          : `
            <div
              class="card"
              style="grid-column:1/-1"
            >
              ${emptyState(
                "fa-solid fa-calendar-days",
                "Aucun événement",
                "Aucun événement n'est actuellement enregistré."
              )}
            </div>
          `
      }

    </div>
  `);
}

/* =========================================================
   ENSEIGNANTS
   ========================================================= */

function canManageTeachers() {
  return isAdmin() || isDirection() || isSecretariat();
}

function canDeleteTeachers() {
  return isAdmin() || isDirection();
}

function renderTeachers() {
  const teachers = filterBySchool(state.teachers);
  const canManage = canManageTeachers();

  setContent(`
    ${pageHeader("Enseignants","Gestion des enseignants de l'établissement.")}
    ${canManage ? `
      <div style="display:flex;justify-content:flex-end;margin:0 0 16px">
        <button class="btn btn-primary" id="add-teacher-btn" type="button">
          <i class="fa-solid fa-plus"></i> Ajouter un enseignant
        </button>
      </div>
    ` : ""}
    <div class="card">
      ${
        teachers.length ? `
          <div class="table-container">
            <table>
              <thead><tr>
                <th>Nom</th><th>Email</th><th>Téléphone</th><th>Matière</th>
                ${canManage ? "<th>Actions</th>" : ""}
              </tr></thead>
              <tbody>
                ${teachers.map(teacher => {
                  const subject = state.subjects.find(item =>
                    String(item.id) === String(teacher.subject_id)
                  );
                  return `
                    <tr>
                      <td>${escapeHTML([teacher.first_name,teacher.last_name].filter(Boolean).join(" ") || teacher.name || "—")}</td>
                      <td>${escapeHTML(teacher.email || "—")}</td>
                      <td>${escapeHTML(teacher.phone || "—")}</td>
                      <td>${escapeHTML(teacher.subject_name || subject?.name || subject?.title || teacher.subject_id || "—")}</td>
                      ${canManage ? `
                        <td>
                          <div style="display:flex;gap:7px;flex-wrap:wrap">
                            <button class="btn btn-secondary" type="button" data-edit-teacher="${escapeHTML(teacher.id)}">
                              <i class="fa-solid fa-pen"></i> Modifier
                            </button>
                            ${canDeleteTeachers() ? `
                              <button class="btn btn-danger" type="button" data-delete-teacher="${escapeHTML(teacher.id)}">
                                <i class="fa-solid fa-trash"></i> Supprimer
                              </button>
                            ` : ""}
                          </div>
                        </td>
                      ` : ""}
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        ` : emptyState("fa-solid fa-chalkboard-user","Aucun enseignant","Ajoute le premier enseignant de ton établissement.")
      }
    </div>
  `);

  const addButton = getElement("add-teacher-btn");
  if (addButton) addButton.addEventListener("click", () => renderTeacherForm());
  document.querySelectorAll("[data-edit-teacher]").forEach(button => {
    button.addEventListener("click", () => {
      const teacher = state.teachers.find(item => String(item.id) === button.dataset.editTeacher);
      if (teacher) renderTeacherForm(teacher);
    });
  });
  document.querySelectorAll("[data-delete-teacher]").forEach(button => {
    button.addEventListener("click", () => deleteTeacher(button.dataset.deleteTeacher));
  });
}

function renderTeacherForm(existingTeacher = null) {
  if (!canManageTeachers()) return;
  const teacher = existingTeacher || {};
  const selectedSubject = teacher.subject_id || "";
  const subjectOptions = state.subjects.map(subject => {
    const id = String(subject.id);
    const label = subject.name || subject.title || "Matière";
    return `<option value="${escapeHTML(id)}" ${String(selectedSubject) === id ? "selected" : ""}>${escapeHTML(label)}</option>`;
  }).join("");

  setContent(`
    ${pageHeader(existingTeacher ? "Modifier un enseignant" : "Ajouter un enseignant","Renseigne les informations professionnelles.")}
    <div class="card" style="max-width:680px">
      <form id="teacher-form">
        <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
          <div class="form-group">
            <label class="form-label" for="teacher-first-name">Prénom</label>
            <input class="app-input" id="teacher-first-name" name="first_name" maxlength="100" value="${escapeHTML(teacher.first_name || "")}" placeholder="Prénom">
          </div>
          <div class="form-group">
            <label class="form-label" for="teacher-last-name">Nom</label>
            <input class="app-input" id="teacher-last-name" name="last_name" maxlength="100" value="${escapeHTML(teacher.last_name || "")}" placeholder="Nom" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="teacher-email">Adresse e-mail</label>
            <input class="app-input" id="teacher-email" name="email" type="email" maxlength="180" value="${escapeHTML(teacher.email || "")}" placeholder="enseignant@exemple.com">
          </div>
          <div class="form-group">
            <label class="form-label" for="teacher-phone">Téléphone</label>
            <input class="app-input" id="teacher-phone" name="phone" maxlength="40" value="${escapeHTML(teacher.phone || "")}" placeholder="+243...">
          </div>
          <div class="form-group" style="grid-column:1/-1">
            <label class="form-label" for="teacher-subject">Matière principale</label>
            <select class="app-input" id="teacher-subject" name="subject_id">
              <option value="">Non attribuée</option>
              ${subjectOptions}
            </select>
          </div>
        </div>
        <p id="teacher-form-error" role="alert" style="display:none;color:var(--danger,#dc2626);margin-top:12px"></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
          <button class="btn btn-secondary" id="cancel-teacher" type="button">Annuler</button>
        </div>
      </form>
    </div>
  `);

  const form = getElement("teacher-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveTeacher(form, existingTeacher);
  });
  const cancel = getElement("cancel-teacher");
  if (cancel) cancel.addEventListener("click", renderTeachers);
}

async function saveTeacher(form, existingTeacher = null) {
  if (!canManageTeachers()) return;
  const formData = new FormData(form);
  const firstName = String(formData.get("first_name") || "").trim();
  const lastName = String(formData.get("last_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const subjectId = String(formData.get("subject_id") || "").trim();
  const errorBox = getElement("teacher-form-error");

  if (!lastName) {
    if (errorBox) {
      errorBox.textContent = "Le nom de l'enseignant est obligatoire.";
      errorBox.style.display = "block";
    }
    return;
  }

  const payload = {
    first_name: firstName || null,
    last_name: lastName,
    email: email || null,
    phone: phone || null,
    subject_id: subjectId || null
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const supabase = getSupabase();
    const result = existingTeacher
      ? await supabase.from("teachers").update(payload).eq("id", existingTeacher.id)
      : await supabase.from("teachers").insert(payload);
    if (result.error) throw result.error;
    await loadData();
    renderTeachers();
  } catch (error) {
    console.error("Erreur enregistrement enseignant :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer l'enseignant. Vérifie les colonnes de la table teachers.";
      errorBox.style.display = "block";
    }
  }
}

async function deleteTeacher(teacherId) {
  if (!canDeleteTeachers()) return;
  if (!window.confirm("Supprimer cet enseignant ?")) return;
  try {
    const { error } = await getSupabase().from("teachers").delete().eq("id", teacherId);
    if (error) throw error;
    await loadData();
    renderTeachers();
  } catch (error) {
    console.error("Erreur suppression enseignant :", error);
    window.alert(error.message || "Impossible de supprimer cet enseignant.");
  }
}

/* =========================================================
   CLASSES
   ========================================================= */

function canManageClasses() {
  return isAdmin() || isDirection() || isSecretariat();
}

function canDeleteClasses() {
  return isAdmin() || isDirection();
}

function renderClasses() {
  const classes = filterBySchool(state.classes);
  const canManage = canManageClasses();

  setContent(`
    ${pageHeader(
      "Classes",
      "Création et organisation des classes scolaires.",
      canManage ? `
        <button class="btn btn-primary" id="add-class-button">
          <i class="fa-solid fa-plus"></i> Ajouter une classe
        </button>
      ` : ""
    )}

    <div id="class-form-container" style="margin-bottom:18px;"></div>

    <div class="cards-grid">
      ${
        classes.length
          ? classes.map(cls => `
              <div class="card">
                <div class="stat-icon">
                  <i class="fa-solid fa-school"></i>
                </div>
                <h3 style="font-family:'Space Grotesk',sans-serif;font-size:18px;margin-bottom:8px;">
                  ${escapeHTML(cls.name || cls.class_name || "Classe")}
                </h3>
                <p style="color:var(--muted);font-size:12px;">
                  ${cls.level ? `Niveau : ${escapeHTML(cls.level)}` : "Classe scolaire"}
                </p>
                <p style="color:var(--muted);font-size:12px;margin-top:6px;">
                  ${state.bulletin_class_subjects.filter(item => String(item.class_id) === String(cls.id)).length} matière(s) du programme synchronisée(s)
                </p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:15px;">
                  <button class="btn btn-secondary" type="button" data-print-class-roster="${escapeHTML(cls.id)}"><i class="fa-solid fa-print"></i> Fiche de classe</button>
                </div>
                ${canManage ? `
                  <div style="display:flex;gap:8px;margin-top:15px;">
                    <button class="btn" data-edit-class="${escapeHTML(cls.id)}">
                      <i class="fa-solid fa-pen"></i> Modifier
                    </button>
                    ${canDeleteClasses() ? `
                      <button class="btn btn-danger" data-delete-class="${escapeHTML(cls.id)}">
                        <i class="fa-solid fa-trash"></i> Supprimer
                      </button>
                    ` : ""}
                  </div>
                ` : ""}
              </div>
            `).join("")
          : `<div class="card" style="grid-column:1/-1;">${emptyState("fa-solid fa-school","Aucune classe","Ajoutez la première classe de votre établissement.")}</div>`
      }
    </div>
  `);

  document.querySelectorAll("[data-print-class-roster]").forEach(button => {
    button.addEventListener("click", () => printClassRoster(button.dataset.printClassRoster));
  });

  const addButton = getElement("add-class-button");
  if (addButton) addButton.addEventListener("click", () => renderClassForm());

  document.querySelectorAll("[data-edit-class]").forEach(button => {
    button.addEventListener("click", () => {
      const cls = state.classes.find(item => String(item.id) === String(button.dataset.editClass));
      if (cls) renderClassForm(cls);
    });
  });

  document.querySelectorAll("[data-delete-class]").forEach(button => {
    button.addEventListener("click", () => deleteClass(button.dataset.deleteClass));
  });
}

function renderClassForm(existingClass = null) {
  if (!canManageClasses()) return;
  const container = getElement("class-form-container");
  if (!container) return;

  const editing = Boolean(existingClass);
  const teacherOptions = filterBySchool(state.teachers).map(teacher => {
    const label = [teacher.first_name, teacher.last_name].filter(Boolean).join(" ") || teacher.email || "Enseignant";
    return `<option value="${escapeHTML(teacher.id)}" ${String(existingClass?.teacher_id || "") === String(teacher.id) ? "selected" : ""}>${escapeHTML(label)}</option>`;
  }).join("");
  container.innerHTML = `
    <div class="card">
      <div class="modal-header">
        <div class="modal-title">${editing ? "Modifier la classe" : "Nouvelle classe"}</div>
        <button class="modal-close" id="close-class-form" type="button" aria-label="Fermer">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form id="class-form">
        <div class="form-grid">
          <div>
            <label class="form-label">Nom de la classe</label>
            <input class="app-input" name="name" required maxlength="100"
              value="${escapeHTML(existingClass?.name || existingClass?.class_name || "")}"
              placeholder="Ex. 1ère scientifique">
          </div>
          <div>
            <label class="form-label">Cycle d'enseignement</label>
            <select class="app-input" name="education_level" required>
              <option value="">Choisir le cycle</option>
              <option value="prescolaire" ${existingClass?.education_level === "prescolaire" ? "selected" : ""}>Préscolaire</option>
              <option value="primaire" ${existingClass?.education_level === "primaire" ? "selected" : ""}>Primaire</option>
              <option value="secondaire_general" ${existingClass?.education_level === "secondaire_general" ? "selected" : ""}>Secondaire général (7e-8e EB)</option>
              <option value="humanites_generales" ${existingClass?.education_level === "humanites_generales" ? "selected" : ""}>Humanités générales</option>
              <option value="humanites_techniques" ${existingClass?.education_level === "humanites_techniques" ? "selected" : ""}>Humanités techniques</option>
              <option value="humanites_professionnelles" ${existingClass?.education_level === "humanites_professionnelles" ? "selected" : ""}>Humanités professionnelles</option>
            </select>
          </div>
          <div>
            <label class="form-label">Année / niveau de classe</label>
            <input class="app-input" name="grade_level" maxlength="60" required
              value="${escapeHTML(existingClass?.grade_level || "")}"
              placeholder="Ex. 1H, 2H, 3H, 4H, 7EB, 6P">
          </div>
          <div>
            <label class="form-label">Section</label>
            <input class="app-input" name="section" maxlength="100"
              value="${escapeHTML(existingClass?.section || "")}"
              placeholder="Ex. Scientifique, Littéraire, Pédagogique">
          </div>
          <div>
            <label class="form-label">Option</label>
            <input class="app-input" name="option_name" maxlength="120"
              value="${escapeHTML(existingClass?.option_name || "")}"
              placeholder="Ex. Math-Physique, Chimie-Biologie">
          </div>
          <div>
            <label class="form-label">Version du programme</label>
            <input class="app-input" name="curriculum_version" maxlength="40"
              value="${escapeHTML(existingClass?.curriculum_version || "RDC-2026-2027")}"
              placeholder="RDC-2026-2027">
          </div>
          <div>
            <label class="form-label">Niveau / description interne</label>
            <input class="app-input" name="level" maxlength="100"
              value="${escapeHTML(existingClass?.level || "")}"
              placeholder="Ex. Secondaire">
          </div>
          <div>
            <label class="form-label">Enseignant titulaire</label>
            <select class="app-input" name="teacher_id">
              <option value="">Non attribué</option>
              ${teacherOptions}
            </select>
          </div>
        </div>
        <div id="class-form-error" style="display:none;margin-top:12px;color:#ff91a0;"></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
          <button type="button" class="btn" id="cancel-class-form">Annuler</button>
          <button type="submit" class="btn btn-primary">${editing ? "Enregistrer" : "Créer la classe"}</button>
        </div>
      </form>
    </div>
  `;

  ["close-class-form","cancel-class-form"].forEach(id => {
    const button = getElement(id);
    if (button) button.addEventListener("click", () => container.innerHTML = "");
  });

  const form = getElement("class-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveClass(form, existingClass);
  });
}

async function saveClass(form, existingClass = null) {
  if (!canManageClasses()) return;
  const supabase = getSupabase();
  const formData = new FormData(form);
  const className = String(formData.get("name") || "").trim();
  const level = String(formData.get("level") || "").trim();
  const teacherId = String(formData.get("teacher_id") || "").trim();
  const errorBox = getElement("class-form-error");

  if (!className) {
    if (errorBox) {
      errorBox.textContent = "Le nom de la classe est obligatoire.";
      errorBox.style.display = "block";
    }
    return;
  }

  const sample = state.classes[0] || {};
  const nameColumn = Object.prototype.hasOwnProperty.call(sample, "class_name") &&
    !Object.prototype.hasOwnProperty.call(sample, "name") ? "class_name" : "name";
  const payload = {
    [nameColumn]: className,
    level: level || null,
    teacher_id: teacherId || null,
    education_level: String(formData.get("education_level") || "").trim() || null,
    grade_level: String(formData.get("grade_level") || "").trim() || null,
    section: String(formData.get("section") || "").trim(),
    option_name: String(formData.get("option_name") || "").trim(),
    curriculum_version: String(formData.get("curriculum_version") || "RDC-2026-2027").trim()
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const result = existingClass
      ? await supabase.from("classes").update(payload).eq("id", existingClass.id).select("id").single()
      : await supabase.from("classes").insert(payload).select("id").single();

    if (result.error) throw result.error;

    const savedClassId = result.data?.id || existingClass?.id;
    if (!savedClassId) {
      throw new Error("La classe a été enregistrée, mais son identifiant est introuvable pour charger ses cours.");
    }

    // Synchronisation ciblée : uniquement la classe créée ou modifiée.
    // Le déclencheur SQL reste également actif et évite les doublons.
    let syncWarning = "";
    const syncResult = await supabase.rpc("dalzon_sync_class_program", {
      p_class_id: savedClassId
    });
    if (syncResult.error) {
      console.error("Classe enregistrée, mais synchronisation du programme impossible :", syncResult.error);
      syncWarning = syncResult.error.message || "Synchronisation des matières impossible.";
    } else if (Number(syncResult.data || 0) === 0) {
      syncWarning = "Aucun cours correspondant trouvé. Vérifiez le cycle, l'année, la section, l'option et la version du programme.";
    }

    await loadData();
    renderClasses();

    if (syncWarning) {
      window.alert("La classe est enregistrée. Synchronisation : " + syncWarning);
    } else {
      window.alert("Classe enregistrée : " + Number(syncResult.data || 0) + " cours associés automatiquement.");
    }
  } catch (error) {
    console.error("Erreur enregistrement classe :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer la classe.";
      errorBox.style.display = "block";
    }
  }
}

async function deleteClass(classId) {
  if (!canDeleteClasses()) return;
  if (!window.confirm("Supprimer cette classe ? Les élèves déjà associés peuvent empêcher cette opération.")) return;

  try {
    const { error } = await getSupabase().from("classes").delete().eq("id", classId);
    if (error) throw error;
    await loadData();
    renderClasses();
  } catch (error) {
    console.error("Erreur suppression classe :", error);
    window.alert(error.message || "Impossible de supprimer cette classe.");
  }
}

/* =========================================================
   MATIÈRES
   ========================================================= */

function canManageSubjects() {
  return isAdmin() || isDirection() || isSecretariat();
}

function canDeleteSubjects() {
  return isAdmin() || isDirection();
}

function renderSubjects() {
  const subjects = filterBySchool(state.subjects);
  const canManage = canManageSubjects();

  setContent(`
    ${pageHeader(
      "Matières",
      "Gestion des matières enseignées dans l'établissement."
    )}

    ${canManage ? `
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
          <div>
            <h3 style="font-family:'Space Grotesk',sans-serif">Référentiel national des programmes</h3>
            <p style="color:var(--muted);font-size:12px;margin-top:5px">${state.national_program_subjects.length} matière(s) de référence chargée(s). Importez le programme officiel une seule fois : les classes correspondantes recevront ensuite leurs matières automatiquement.</p>
          </div>
          <span class="badge badge-success">Catalogue central</span>
        </div>
        <details style="margin-top:14px">
          <summary style="cursor:pointer;font-weight:600">Importer / mettre à jour le catalogue (CSV)</summary>
          <p style="color:var(--muted);font-size:12px;line-height:1.6;margin:10px 0">Une ligne par matière, séparée par des points-virgules. Ordre des colonnes : cycle;année;section;option;matière;domaine;sous-domaine;ordre;max travaux S1;max examen S1;max travaux S2;max examen S2;version;URL source. Les données doivent être recopiées des documents officiels du ministère.</p>
          <textarea class="app-textarea" id="national-program-csv" rows="7" placeholder="humanites_generales;1H;scientifique;math-physique;Mathématiques;DOMAINE DES SCIENCES;Mathématiques;1;30;60;30;60;RDC-2026;https://edu-nc.gouv.cd/programmes-nationaux"></textarea>
          <p id="national-program-import-status" role="status" style="font-size:12px;margin-top:9px"></p>
          <button class="btn btn-primary" id="national-program-import" type="button" style="margin-top:10px"><i class="fa-solid fa-cloud-arrow-up"></i> Importer et synchroniser les classes</button>
        </details>
      </div>
      <div style="display:flex;justify-content:flex-end;margin:0 0 16px">
        <button class="btn btn-primary" id="add-subject-btn" type="button">
          <i class="fa-solid fa-plus"></i> Ajouter une matière locale
        </button>
      </div>
    ` : ""}

    <div class="cards-grid">
      ${
        subjects.length
          ? subjects.map(subject => `
              <div class="card">
                <div class="stat-icon"><i class="fa-solid fa-book"></i></div>
                <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px">
                  ${escapeHTML(subject.name || subject.title || "Matière")}
                </h3>
                ${subject.description ? `
                  <p style="color:var(--muted);font-size:12px;line-height:1.5;margin-top:7px">
                    ${escapeHTML(subject.description)}
                  </p>
                ` : ""}
                ${canManage ? `
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
                    <button class="btn btn-secondary" type="button" data-edit-subject="${escapeHTML(subject.id)}">
                      <i class="fa-solid fa-pen"></i> Modifier
                    </button>
                    ${canDeleteSubjects() ? `
                      <button class="btn btn-danger" type="button" data-delete-subject="${escapeHTML(subject.id)}">
                        <i class="fa-solid fa-trash"></i> Supprimer
                      </button>
                    ` : ""}
                  </div>
                ` : ""}
              </div>
            `).join("")
          : `
            <div class="card" style="grid-column:1/-1">
              ${emptyState("fa-solid fa-book","Aucune matière","Aucune matière n'est actuellement disponible.")}
            </div>
          `
      }
    </div>
  `);

  const addButton = getElement("add-subject-btn");
  if (addButton) addButton.addEventListener("click", () => renderSubjectForm());

  const importButton = getElement("national-program-import");
  if (importButton) importButton.addEventListener("click", importNationalProgramCsv);

  document.querySelectorAll("[data-edit-subject]").forEach(button => {
    button.addEventListener("click", () => {
      const subject = state.subjects.find(item => String(item.id) === button.dataset.editSubject);
      if (subject) renderSubjectForm(subject);
    });
  });

  document.querySelectorAll("[data-delete-subject]").forEach(button => {
    button.addEventListener("click", () => deleteSubject(button.dataset.deleteSubject));
  });
}

async function importNationalProgramCsv() {
  if (!canManageSubjects()) return;
  const textarea = getElement("national-program-csv");
  const status = getElement("national-program-import-status");
  const lines = String(textarea?.value || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) {
    if (status) status.textContent = "Collez d'abord les lignes du programme officiel.";
    return;
  }

  const rows = [];
  for (const line of lines) {
    if (/^cycle\s*;/i.test(line) || /^education_level\s*;/i.test(line)) continue;
    const cols = line.split(";").map(value => value.trim().replace(/^"|"$/g, ""));
    if (cols.length < 5 || !cols[0] || !cols[1] || !cols[4]) continue;
    rows.push({
      education_level: cols[0],
      grade_level: cols[1],
      section: cols[2] || "",
      option_name: cols[3] || "",
      subject_name: cols[4],
      domain_name: cols[5] || "BRANCHES",
      subdomain_name: cols[6] || "",
      display_order: Number(cols[7] || rows.length + 1),
      max_work_s1: Number(cols[8] || 30),
      max_exam_s1: Number(cols[9] || 60),
      max_work_s2: Number(cols[10] || 30),
      max_exam_s2: Number(cols[11] || 60),
      curriculum_version: cols[12] || "RDC-2026-2027",
      source_title: "MINEDU-NC — Programmes nationaux",
      source_url: cols[13] || "https://edu-nc.gouv.cd/programmes-nationaux",
      active: true
    });
  }

  if (!rows.length) {
    if (status) status.textContent = "Aucune ligne exploitable. Vérifiez les 14 colonnes séparées par des points-virgules.";
    return;
  }

  if (status) status.textContent = "Import de " + rows.length + " matière(s) en cours…";
  try {
    const { error } = await getSupabase()
      .from("national_program_subjects")
      .upsert(rows, { onConflict: "education_level,grade_level,section,option_name,subject_name,curriculum_version" });
    if (error) throw error;

    const refresh = await getSupabase().rpc("dalzon_refresh_school_programs");
    if (refresh.error) throw refresh.error;

    await loadData();
    renderSubjects();
    window.alert("Catalogue importé. " + rows.length + " matière(s) traitée(s) et " + (refresh.data || 0) + " classe(s) synchronisée(s).");
  } catch (error) {
    console.error("Import du programme national impossible :", error);
    if (status) status.textContent = error.message || "Erreur pendant l'import. Vérifiez la migration SQL et les autorisations.";
  }
}

function renderSubjectForm(existingSubject = null) {
  if (!canManageSubjects()) return;
  const subject = existingSubject || {};
  setContent(`
    ${pageHeader(existingSubject ? "Modifier une matière" : "Ajouter une matière","Renseigne les informations de la matière.")}
    <div class="card" style="max-width:620px">
      <form id="subject-form">
        <div class="form-group">
          <label class="form-label" for="subject-name">Nom de la matière</label>
          <input class="app-input" id="subject-name" name="name" required maxlength="120"
            value="${escapeHTML(subject.name || subject.title || "")}" placeholder="Ex. Mathématiques">
        </div>
        <div class="form-group" style="margin-top:14px">
          <label class="form-label" for="subject-description">Description (facultatif)</label>
          <textarea class="app-input" id="subject-description" name="description" rows="3"
            placeholder="Description de la matière">${escapeHTML(subject.description || "")}</textarea>
        </div>
        <p id="subject-form-error" role="alert" style="display:none;color:var(--danger,#dc2626);margin-top:12px"></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
          <button class="btn btn-secondary" id="cancel-subject" type="button">Annuler</button>
        </div>
      </form>
    </div>
  `);

  const form = getElement("subject-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveSubject(form, existingSubject);
  });
  const cancel = getElement("cancel-subject");
  if (cancel) cancel.addEventListener("click", renderSubjects);
}

async function saveSubject(form, existingSubject = null) {
  if (!canManageSubjects()) return;
  const supabase = getSupabase();
  const formData = new FormData(form);
  const subjectName = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const errorBox = getElement("subject-form-error");

  if (!subjectName) {
    if (errorBox) {
      errorBox.textContent = "Le nom de la matière est obligatoire.";
      errorBox.style.display = "block";
    }
    return;
  }

  const sample = state.subjects[0] || {};
  const nameColumn = Object.prototype.hasOwnProperty.call(sample, "title") &&
    !Object.prototype.hasOwnProperty.call(sample, "name") ? "title" : "name";
  const payload = { [nameColumn]: subjectName, description: description || null };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const result = existingSubject
      ? await supabase.from("subjects").update(payload).eq("id", existingSubject.id)
      : await supabase.from("subjects").insert(payload);
    if (result.error) throw result.error;
    await loadData();
    renderSubjects();
  } catch (error) {
    console.error("Erreur enregistrement matière :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer la matière.";
      errorBox.style.display = "block";
    }
  }
}

async function deleteSubject(subjectId) {
  if (!canDeleteSubjects()) return;
  if (!window.confirm("Supprimer cette matière ?")) return;
  try {
    const { error } = await getSupabase().from("subjects").delete().eq("id", subjectId);
    if (error) throw error;
    await loadData();
    renderSubjects();
  } catch (error) {
    console.error("Erreur suppression matière :", error);
    window.alert(error.message || "Impossible de supprimer cette matière.");
  }
}

/* =========================================================
   PAIEMENTS
   ========================================================= */

function canManagePayments() {
  return isAdmin() || isDirection() || isSecretariat() || isGestion();
}

function getVisiblePayments() {
  const payments = filterBySchool(state.payments);
  if (canManagePayments()) return payments;
  const ids = new Set(getVisibleStudents().map(student => String(student.id)));
  return payments.filter(payment => ids.has(String(payment.student_id || "")));
}

function renderPayments() {
  const payments = getVisiblePayments();
  const students = getVisibleStudents();
  const classes = filterBySchool(state.classes);
  const classOptions = classes.map(cls => '<option value="'+escapeHTML(cls.id)+'">'+escapeHTML(cls.name||cls.class_name||"Classe")+'</option>').join("");
  const canManage = canManagePayments();

  setContent(`
    ${pageHeader("Paiements","Suivi des frais et paiements scolaires.", canManage ? '<button class="btn btn-secondary" type="button" id="payments-bulk-pdf"><i class="fa-solid fa-file-pdf"></i> Tous les reçus PDF</button>' : "")}
    ${canManage ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Enregistrer un paiement</h3>
        ${students.length ? `
          <form id="payment-form">
            <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
              <div><label class="form-label" for="payment-class">Classe</label><select class="app-input" id="payment-class" required><option value="">Choisir une classe</option>${classOptions}</select></div>
              <div><label class="form-label" for="payment-student-search">Rechercher l’élève</label><input class="app-input" id="payment-student-search" type="search" placeholder="Nom, prénom ou matricule" disabled></div>
              <div><label class="form-label" for="payment-student">Élève</label><select class="app-input" id="payment-student" name="student_id" required disabled><option value="">Choisir d’abord une classe</option></select></div>
              <div><label class="form-label" for="payment-fee-label">Motif des frais</label><input class="app-input" id="payment-fee-label" name="fee_label" placeholder="Minerval, inscription, uniforme..."></div>
              <div><label class="form-label" for="payment-amount">Montant</label><input class="app-input" id="payment-amount" name="amount" type="number" min="0.01" step="0.01" required></div>
              <div><label class="form-label" for="payment-method">Mode de paiement</label><select class="app-input" id="payment-method" name="payment_method"><option value="Espèces">Espèces</option><option value="Mobile Money">Mobile Money</option><option value="Banque">Banque</option><option value="Autre">Autre</option></select></div>
              <div><label class="form-label" for="payment-currency">Devise</label><select class="app-input" id="payment-currency" name="currency"><option value="USD">USD</option><option value="CDF">CDF</option></select></div>
              <div><label class="form-label" for="payment-status">Statut</label><select class="app-input" id="payment-status" name="status"><option value="paid">Payé</option><option value="pending">En attente</option><option value="partial">Partiel</option></select></div>
            </div>
            <p id="payment-form-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
            <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-receipt"></i> Enregistrer le paiement</button>
          </form>
        ` : '<p style="color:var(--muted)">Aucun élève disponible.</p>'}
      </div>
    ` : ""}
    <div class="card">
      ${payments.length ? `
        <div class="table-container"><table>
          <thead><tr><th>Élève</th><th>Motif</th><th>Montant</th><th>Devise</th><th>Statut</th><th>Date</th><th>Reçu</th></tr></thead>
          <tbody>${payments.slice().sort((a,b) => String(b.created_at || b.date || "").localeCompare(String(a.created_at || a.date || ""))).map(payment => {
            const student = students.find(item => String(item.id) === String(payment.student_id));
            const status = String(payment.status || payment.statut || "").toLowerCase();
            const success = status.includes("paid") || status.includes("payé") || status.includes("complete");
            const label = payment.student_name || (student ? getStudentLabel(student) : payment.student_id || "—");
            return `<tr><td>${escapeHTML(label)}</td><td>${escapeHTML(payment.fee_label || "Frais scolaires")}</td><td>${escapeHTML(payment.amount ?? "—")}</td><td>${escapeHTML(payment.currency || "—")}</td><td><span class="badge ${success ? "badge-success" : "badge-warning"}">${escapeHTML(payment.status || payment.statut || "—")}</span></td><td>${formatDate(payment.paid_at || payment.created_at || payment.date)}</td><td>${success ? `<button class="btn" type="button" data-payment-receipt="${escapeHTML(payment.id)}"><i class="fa-solid fa-print"></i> Reçu</button>` : "En attente"}</td></tr>`;
          }).join("")}</tbody>
        </table></div>
      ` : emptyState("fa-solid fa-wallet","Aucun paiement","Les paiements autorisés pour votre compte apparaîtront ici.")}
    </div>
  `);

  getElement("payments-bulk-pdf")?.addEventListener("click", printAllPaymentReceipts);
  document.querySelectorAll("[data-payment-receipt]").forEach(button => {
    button.addEventListener("click", () => printPaymentReceipt(button.dataset.paymentReceipt));
  });
  const classSelect = getElement("payment-class");
  const studentSelect = getElement("payment-student");
  const studentSearch = getElement("payment-student-search");
  const fillPaymentStudents = () => {
    if (!studentSelect) return;
    const classId = String(classSelect?.value || "");
    const query = String(studentSearch?.value || "").trim().toLocaleLowerCase("fr");
    const list = students.filter(student => String(student.class_id) === classId)
      .filter(student => (getStudentLabel(student) + " " + (student.matricule || "")).toLocaleLowerCase("fr").includes(query));
    studentSelect.innerHTML = '<option value="">Choisir un élève (' + list.length + ')</option>' +
      list.map(student => '<option value="' + escapeHTML(student.id) + '">' + escapeHTML(getStudentLabel(student)) + (student.matricule ? ' — ' + escapeHTML(student.matricule) : "") + '</option>').join("");
    studentSelect.disabled = !classId || !list.length;
    if (studentSearch) studentSearch.disabled = !classId;
  };
  classSelect?.addEventListener("change", () => {
    if (studentSearch) studentSearch.value = "";
    fillPaymentStudents();
  });
  studentSearch?.addEventListener("input", fillPaymentStudents);

  const form = getElement("payment-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await savePayment(form);
  });
}

async function savePayment(form) {
  if (!canManagePayments()) return;
  const data = new FormData(form);
  const studentId = String(data.get("student_id") || "").trim();
  const amount = Number(data.get("amount"));
  const currency = String(data.get("currency") || "USD");
  const status = String(data.get("status") || "paid");
  const errorBox = getElement("payment-form-error");

  if (!studentId || !Number.isFinite(amount) || amount <= 0) {
    if (errorBox) {
      errorBox.textContent = "Sélectionnez un élève et saisissez un montant valide.";
      errorBox.style.display = "block";
    }
    return;
  }

  const receiptNumber = "DZ-" + new Date().getFullYear() + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const payload = {
    student_id: studentId,
    amount,
    currency,
    status,
    receipt_number: receiptNumber,
    fee_label: String(data.get("fee_label") || "").trim() || "Frais scolaires",
    payment_method: String(data.get("payment_method") || "Espèces"),
    paid_at: status === "paid" ? new Date().toISOString() : null
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const { error } = await getSupabase().from("payments").insert(payload);
    if (error) throw error;
    await loadData();
    renderPayments();
  } catch (error) {
    console.error("Erreur enregistrement paiement :", error);
    if (errorBox) {
      errorBox.textContent = error.message || "Impossible d'enregistrer ce paiement. Vérifiez les colonnes et les autorisations de la table payments.";
      errorBox.style.display = "block";
    }
  }
}

/* =========================================================
   GESTION FINANCIÈRE — FRAIS ET DÉPENSES
   ========================================================= */

function canManageFinance() {
  return isAdmin() || isDirection() || isGestion();
}

function renderFinance() {
  if (!canManageFinance()) {
    setContent(emptyState("fa-solid fa-lock", "Accès limité", "Cette rubrique est réservée à la direction et à la comptabilité."));
    return;
  }
  const schoolId = getCurrentSchoolId();
  const feeTypes = filterBySchool(state.school_fee_types);
  const expenses = filterBySchool(state.school_expenses)
    .slice().sort((a,b) => String(b.expense_date || b.created_at || "").localeCompare(String(a.expense_date || a.created_at || "")));
  const usd = expenses.filter(x => x.currency === "USD").reduce((s,x) => s + Number(x.amount || 0), 0);
  const cdf = expenses.filter(x => x.currency === "CDF").reduce((s,x) => s + Number(x.amount || 0), 0);
  const year = state.schools.find(x => String(x.id) === String(schoolId))?.current_academic_year || "";

  setContent(`
    ${pageHeader("Gestion financière", "Configurez les frais scolaires et suivez les dépenses de votre établissement.")}
    <div class="cards-grid" style="margin-bottom:18px">
      <div class="card stat-card"><div class="stat-icon"><i class="fa-solid fa-list-check"></i></div><div class="stat-value">${feeTypes.length}</div><div class="stat-label">Types de frais configurés</div></div>
      <div class="card stat-card"><div class="stat-icon"><i class="fa-solid fa-dollar-sign"></i></div><div class="stat-value">${usd.toLocaleString("fr-FR",{maximumFractionDigits:2})} $</div><div class="stat-label">Dépenses enregistrées en USD</div></div>
      <div class="card stat-card"><div class="stat-icon"><i class="fa-solid fa-coins"></i></div><div class="stat-value">${cdf.toLocaleString("fr-FR",{maximumFractionDigits:2})} FC</div><div class="stat-label">Dépenses enregistrées en CDF</div></div>
    </div>
    <div class="card" style="margin-bottom:18px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Configurer un frais scolaire</h3>
      <form id="fee-type-form">
        <div class="form-grid">
          <div><label class="form-label" for="fee-type-name">Nom du frais</label><input class="app-input" id="fee-type-name" name="name" required placeholder="Minerval, inscription, uniforme…"></div>
          <div><label class="form-label" for="fee-type-amount">Montant prévu</label><input class="app-input" id="fee-type-amount" name="default_amount" type="number" min="0" step="0.01" required></div>
          <div><label class="form-label" for="fee-type-currency">Devise</label><select class="app-input" id="fee-type-currency" name="currency"><option value="USD">USD</option><option value="CDF">CDF</option></select></div>
          <div><label class="form-label" for="fee-type-frequency">Périodicité</label><select class="app-input" id="fee-type-frequency" name="frequency"><option value="once">Une seule fois</option><option value="monthly">Mensuel</option><option value="termly">Par trimestre</option><option value="yearly">Annuel</option><option value="custom">Personnalisé</option></select></div>
          <div><label class="form-label" for="fee-type-year">Année scolaire</label><input class="app-input" id="fee-type-year" name="academic_year" value="${escapeHTML(year)}" placeholder="2026-2027"></div>
        </div>
        <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-plus"></i> Ajouter le frais</button>
        <p id="fee-type-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
      </form>
      <div style="margin-top:18px"><h4 style="margin-bottom:10px">Frais configurés</h4>
        ${feeTypes.length ? `<div class="table-container"><table><thead><tr><th>Frais</th><th>Montant</th><th>Périodicité</th><th>Année</th><th>État</th></tr></thead><tbody>${feeTypes.map(x=>`<tr><td>${escapeHTML(x.name)}</td><td>${Number(x.default_amount||0).toLocaleString("fr-FR")} ${escapeHTML(x.currency||"USD")}</td><td>${escapeHTML(x.frequency||"—")}</td><td>${escapeHTML(x.academic_year||"—")}</td><td>${x.is_active===false?"Inactif":"Actif"}</td></tr>`).join("")}</tbody></table></div>` : emptyState("fa-solid fa-receipt","Aucun frais configuré","Ajoutez les frais appliqués par votre établissement.")}
      </div>
    </div>
    <div class="card" style="margin-bottom:18px">
      <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Enregistrer une dépense</h3>
      <form id="school-expense-form">
        <div class="form-grid">
          <div><label class="form-label" for="expense-category">Catégorie</label><input class="app-input" id="expense-category" name="category" required placeholder="Électricité, matériel, entretien…"></div>
          <div><label class="form-label" for="expense-description">Description</label><input class="app-input" id="expense-description" name="description" required placeholder="Détail de la dépense"></div>
          <div><label class="form-label" for="expense-amount">Montant</label><input class="app-input" id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required></div>
          <div><label class="form-label" for="expense-currency">Devise</label><select class="app-input" id="expense-currency" name="currency"><option value="USD">USD</option><option value="CDF">CDF</option></select></div>
          <div><label class="form-label" for="expense-date">Date</label><input class="app-input" id="expense-date" name="expense_date" type="date" value="${new Date().toISOString().slice(0,10)}" required></div>
          <div><label class="form-label" for="expense-method">Mode de paiement</label><select class="app-input" id="expense-method" name="payment_method"><option value="Espèces">Espèces</option><option value="Mobile Money">Mobile Money</option><option value="Banque">Banque</option><option value="Autre">Autre</option></select></div>
          <div class="full"><label class="form-label" for="expense-reference">Référence / fournisseur (facultatif)</label><input class="app-input" id="expense-reference" name="reference" placeholder="Référence, fournisseur ou justificatif"></div>
        </div>
        <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-floppy-disk"></i> Enregistrer la dépense</button>
        <p id="expense-form-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
      </form>
    </div>
    <div class="card"><h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Historique des dépenses</h3>
      ${expenses.length ? `<div class="table-container"><table><thead><tr><th>Date</th><th>Catégorie</th><th>Description</th><th>Montant</th><th>Mode</th></tr></thead><tbody>${expenses.map(x=>`<tr><td>${formatDate(x.expense_date)}</td><td>${escapeHTML(x.category)}</td><td>${escapeHTML(x.description)}</td><td>${Number(x.amount||0).toLocaleString("fr-FR")} ${escapeHTML(x.currency||"USD")}</td><td>${escapeHTML(x.payment_method||"—")}</td></tr>`).join("")}</tbody></table></div>` : emptyState("fa-solid fa-wallet","Aucune dépense","Les dépenses enregistrées apparaîtront ici.")}
    </div>
  `);

  const feeForm = getElement("fee-type-form");
  feeForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(feeForm);
    const payload = {
      school_id: schoolId,
      name: String(data.get("name")||"").trim(),
      default_amount: Number(data.get("default_amount")),
      currency: String(data.get("currency")||"USD"),
      frequency: String(data.get("frequency")||"once"),
      academic_year: String(data.get("academic_year")||"").trim() || null,
      created_by: currentUser?.id || null
    };
    const errorBox = getElement("fee-type-error");
    try {
      if (!schoolId || !payload.name || !Number.isFinite(payload.default_amount) || payload.default_amount < 0) throw new Error("Vérifiez le nom et le montant du frais.");
      const { error } = await getSupabase().from("school_fee_types").insert(payload);
      if (error) throw error;
      await loadData(); renderFinance();
    } catch (error) { if (errorBox) { errorBox.textContent=error.message||"Enregistrement impossible."; errorBox.style.display="block"; } }
  });

  const expenseForm = getElement("school-expense-form");
  expenseForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(expenseForm);
    const payload = {
      school_id: schoolId,
      category: String(data.get("category")||"").trim(),
      description: String(data.get("description")||"").trim(),
      amount: Number(data.get("amount")),
      currency: String(data.get("currency")||"USD"),
      expense_date: String(data.get("expense_date")||""),
      payment_method: String(data.get("payment_method")||""),
      reference: String(data.get("reference")||"").trim() || null,
      recorded_by: currentUser?.id || null
    };
    const errorBox = getElement("expense-form-error");
    try {
      if (!schoolId || !payload.category || !payload.description || !Number.isFinite(payload.amount) || payload.amount <= 0) throw new Error("Complétez les champs obligatoires et saisissez un montant valide.");
      const { error } = await getSupabase().from("school_expenses").insert(payload);
      if (error) throw error;
      await loadData(); renderFinance();
    } catch (error) { if (errorBox) { errorBox.textContent=error.message||"Enregistrement impossible."; errorBox.style.display="block"; } }
  });
}


/* =========================================================
   ANNONCES — COMMUNICATION DE L'ÉTABLISSEMENT
   ========================================================= */
function canManageAnnouncements() {
  return isAdmin() || isDirection() || isSecretariat();
}
function announcementAudienceLabel(value) {
  return ({all:"Tout l'établissement",students:"Élèves",parents:"Parents",teachers:"Enseignants",staff:"Personnel",class:"Classe ciblée"})[value] || "Tout l'établissement";
}
function getVisibleAnnouncements() {
  const role = getRole();
  const visibleStudents = getVisibleStudents();
  const classIds = new Set(visibleStudents.map(s => String(s.class_id || "")));
  if (isTeacher()) getTeacherAssignments().classIds.forEach(id => classIds.add(String(id)));
  const now = Date.now();
  return filterBySchool(state.school_announcements).filter(item => {
    const manager = canManageAnnouncements();
    if (!manager && (!item.is_published || (item.publish_at && new Date(item.publish_at).getTime() > now) || (item.expires_at && new Date(item.expires_at).getTime() < now))) return false;
    const audience = item.audience || "all";
    if (manager || audience === "all") return true;
    if (audience === "students" && role === "student") return true;
    if (audience === "parents" && role === "parent") return true;
    if (audience === "teachers" && role === "teacher") return true;
    if (audience === "staff" && ["admin","direction","secretariat","gestion"].includes(role)) return true;
    return audience === "class" && classIds.has(String(item.class_id || ""));
  }).sort((a,b) => String(b.publish_at || b.created_at || "").localeCompare(String(a.publish_at || a.created_at || "")));
}
function renderAnnouncements() {
  const canManage = canManageAnnouncements();
  const items = getVisibleAnnouncements();
  const userId = String(currentUser?.id || currentProfile?.id || "");
  const readIds = new Set(filterBySchool(state.school_announcement_reads).filter(x => String(x.user_id) === userId).map(x => String(x.announcement_id)));
  const classes = filterBySchool(state.classes);
  const options = classes.map(c => '<option value="' + escapeHTML(c.id) + '">' + escapeHTML(c.name || c.class_name || "Classe") + '</option>').join("");
  let cards = "";
  items.forEach(item => {
    const cls = classes.find(c => String(c.id) === String(item.class_id));
    const read = readIds.has(String(item.id));
    cards += '<article class="card" style="grid-column:1/-1;margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap"><div><span class="badge">' + escapeHTML(announcementAudienceLabel(item.audience)) + '</span> ' + (!item.is_published ? '<span class="badge badge-warning">Brouillon</span>' : '') + (read ? '<span class="badge badge-success">Lu</span>' : '') + '<h3 style="font-family:Space Grotesk,sans-serif;font-size:18px;margin-top:10px">' + escapeHTML(item.title) + '</h3><p style="font-size:12px;color:var(--muted);margin-top:5px">' + escapeHTML(cls?.name || (item.audience === "class" ? "Classe" : "Établissement")) + ' · ' + formatDate(item.publish_at || item.created_at) + '</p></div><div style="display:flex;gap:8px;align-items:center">' + '<button class="btn btn-secondary" type="button" data-announcement-pdf="' + escapeHTML(item.id) + '"><i class="fa-solid fa-file-pdf"></i> PDF</button>' + (canManage ? '<button class="btn btn-danger" type="button" data-announcement-delete="' + escapeHTML(item.id) + '"><i class="fa-solid fa-trash"></i></button>' : '') + '</div></div><div style="white-space:pre-wrap;line-height:1.7;color:#dce4ed;margin-top:16px">' + escapeHTML(item.body) + '</div>' + (!canManage && !read ? '<button class="btn btn-primary" style="margin-top:14px" type="button" data-announcement-read="' + escapeHTML(item.id) + '">Marquer comme lu</button>' : '') + '</article>';
  });
  let form = "";
  if (canManage) {
    form = '<div class="card" id="announcement-editor" style="display:none;margin-bottom:18px"><h3 style="font-family:Space Grotesk,sans-serif;margin-bottom:14px">Nouvelle annonce</h3><form id="announcement-form"><div class="form-grid"><div class="full"><label class="form-label">Titre</label><input class="app-input" name="title" maxlength="180" required></div><div><label class="form-label">Destinataires</label><select class="app-input" id="announcement-audience" name="audience"><option value="all">Tout l’établissement</option><option value="students">Élèves</option><option value="parents">Parents</option><option value="teachers">Enseignants</option><option value="staff">Personnel</option><option value="class">Une classe</option></select></div><div id="announcement-class-wrap" style="display:none"><label class="form-label">Classe</label><select class="app-input" name="class_id" id="announcement-class"><option value="">Choisir</option>' + options + '</select></div><div><label class="form-label">Publication prévue</label><input class="app-input" name="publish_at" type="datetime-local"></div><div><label class="form-label">Expiration (facultatif)</label><input class="app-input" name="expires_at" type="datetime-local"></div><div class="full"><label class="form-label">Message</label><textarea class="app-textarea" name="body" rows="5" maxlength="12000" required></textarea></div><div class="full"><label><input type="checkbox" name="is_published" checked> Publier (décocher pour enregistrer en brouillon)</label></div></div><p id="announcement-error" role="alert" style="display:none;color:#ff91a0;margin-top:12px"></p><div style="display:flex;gap:10px;margin-top:14px"><button class="btn btn-primary" type="submit">Enregistrer</button><button class="btn" type="button" id="announcement-cancel">Annuler</button></div></form></div>';
  }
  setContent(pageHeader("Annonces","Informations et communications de votre établissement.",canManage ? '<button class="btn btn-primary" id="announcement-new" type="button"><i class="fa-solid fa-plus"></i> Nouvelle annonce</button>' : '') + form + (cards || emptyState("fa-solid fa-bullhorn","Aucune annonce","Les communications destinées à votre compte apparaîtront ici.")));
  const editor = getElement("announcement-editor");
  getElement("announcement-new")?.addEventListener("click", () => { if (editor) editor.style.display = editor.style.display === "none" ? "block" : "none"; });
  getElement("announcement-cancel")?.addEventListener("click", () => { if (editor) editor.style.display = "none"; });
  const audience = getElement("announcement-audience");
  const refreshClass = () => { const needed = audience?.value === "class"; const wrap = getElement("announcement-class-wrap"); const field = getElement("announcement-class"); if (wrap) wrap.style.display = needed ? "block" : "none"; if (field) field.required = Boolean(needed); };
  audience?.addEventListener("change", refreshClass); refreshClass();
  getElement("announcement-form")?.addEventListener("submit", async event => { event.preventDefault(); await saveAnnouncement(event.currentTarget); });
  document.querySelectorAll("[data-announcement-delete]").forEach(button => button.addEventListener("click", () => deleteAnnouncement(button.dataset.announcementDelete)));
  document.querySelectorAll("[data-announcement-read]").forEach(button => button.addEventListener("click", () => markAnnouncementRead(button.dataset.announcementRead)));
  document.querySelectorAll("[data-announcement-pdf]").forEach(button => button.addEventListener("click", () => {
    const item = filterBySchool(state.school_announcements).find(x => String(x.id) === String(button.dataset.announcementPdf));
    if (item) printAnnouncementPDF(item);
  }));
}
function printAnnouncementPDF(item) {
  const school = getSchoolBranding();
  const cls = filterBySchool(state.classes).find(x => String(x.id) === String(item.class_id));
  const logo = school.logo ? '<img src="' + escapeHTML(school.logo) + '" alt="Logo" style="width:76px;height:76px;object-fit:contain;background:#fff;padding:5px;border-radius:8px">' : "";
  const body = '<div style="display:flex;align-items:center;gap:15px;border-bottom:3px solid #173b63;padding-bottom:14px;margin-bottom:22px">' + logo + '<div><h1 style="font-size:19pt;color:#173b63;margin:0 0 5px">' + escapeHTML(school.name) + '</h1><p style="margin:3px 0;color:#64748b">' + escapeHTML([school.address,school.city,school.province].filter(Boolean).join(" · ")) + '</p><p style="margin:3px 0;color:#64748b">' + escapeHTML([school.phone,school.email].filter(Boolean).join(" · ")) + '</p></div></div><p style="font-size:10pt;color:#64748b">COMMUNICATION DE L’ÉTABLISSEMENT</p><h2 style="font-size:20pt;color:#173b63;margin:12px 0 8px">' + escapeHTML(item.title) + '</h2><p style="color:#64748b;font-size:10pt">Destinataires : ' + escapeHTML(announcementAudienceLabel(item.audience)) + (cls ? ' · ' + escapeHTML(cls.name || cls.class_name || "Classe") : '') + '</p><p style="color:#64748b;font-size:10pt">Date de publication : ' + formatDateTime(item.publish_at || item.created_at) + (item.expires_at ? ' · Expire le : ' + formatDateTime(item.expires_at) : '') + '</p><hr style="border:0;border-top:1px solid #cbd5e1;margin:20px 0"><div style="white-space:pre-wrap;line-height:1.8;font-size:12pt">' + escapeHTML(item.body) + '</div>';
  openPrintDocument("Annonce — " + item.title, body);
}

async function saveAnnouncement(form) {
  if (!canManageAnnouncements()) return;
  const data = new FormData(form), schoolId = getCurrentSchoolId();
  const audience = String(data.get("audience") || "all"), classId = String(data.get("class_id") || "").trim() || null;
  const title = String(data.get("title") || "").trim(), body = String(data.get("body") || "").trim();
  const publishValue = String(data.get("publish_at") || ""), expiryValue = String(data.get("expires_at") || "");
  const publishAt = publishValue ? new Date(publishValue).toISOString() : new Date().toISOString();
  const expiresAt = expiryValue ? new Date(expiryValue).toISOString() : null;
  const errorBox = getElement("announcement-error");
  try {
    if (!schoolId || !title || !body) throw new Error("L'établissement, le titre et le message sont obligatoires.");
    if (audience === "class" && !classId) throw new Error("Choisissez la classe destinataire.");
    if (expiresAt && new Date(expiresAt) <= new Date(publishAt)) throw new Error("L'expiration doit être après la publication.");
    if (classId && !filterBySchool(state.classes).some(c => String(c.id) === classId)) throw new Error("Cette classe n'appartient pas à votre établissement.");
    const payload = {school_id:schoolId,title,body,audience,class_id:audience === "class" ? classId : null,publish_at:publishAt,expires_at:expiresAt,is_published:data.get("is_published") === "on",created_by:currentUser?.id || currentProfile?.id || null};
    const result = await getSupabase().from("school_announcements").insert(payload);
    if (result.error) throw result.error;
    await loadData(); renderAnnouncements();
  } catch (error) { if (errorBox) { errorBox.textContent = error.message || "Enregistrement impossible."; errorBox.style.display = "block"; } }
}
async function deleteAnnouncement(id) {
  if (!canManageAnnouncements() || !window.confirm("Supprimer cette annonce ?")) return;
  try { const result = await getSupabase().from("school_announcements").delete().eq("id",id); if (result.error) throw result.error; await loadData(); renderAnnouncements(); }
  catch (error) { window.alert(error.message || "Suppression impossible."); }
}
async function markAnnouncementRead(id) {
  const userId = currentUser?.id || currentProfile?.id;
  if (!userId || canManageAnnouncements()) return;
  try {
    const result = await getSupabase().from("school_announcement_reads").upsert({announcement_id:id,user_id:userId,read_at:new Date().toISOString()},{onConflict:"announcement_id,user_id"});
    if (result.error) throw result.error;
    await loadData(); renderAnnouncements();
  } catch (error) { window.alert(error.message || "Impossible d'enregistrer la lecture."); }
}

/* =========================================================
   NOTIFICATIONS — MESSAGES INTERNES PAR ÉTABLISSEMENT
   ========================================================= */

function canManageNotifications() {
  return isAdmin() || isDirection() || isSecretariat();
}

function getVisibleNotifications() {
  const role = getRole();
  const userId = String(currentUser?.id || currentProfile?.id || "");
  return filterBySchool(state.school_notifications)
    .filter(item => String(item.recipient_user_id || "") === userId ||
      (!item.recipient_user_id && (item.target_role === "all" || item.target_role === role)))
    .sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
}

function renderNotifications() {
  const items = getVisibleNotifications();
  const reads = new Set(filterBySchool(state.school_notification_reads)
    .filter(row => String(row.user_id) === String(currentUser?.id || currentProfile?.id || ""))
    .map(row => String(row.notification_id)));
  const manager = canManageNotifications();
  const options = [
    ["all","Toute l'école"],["direction","Direction"],["secretariat","Secrétariat"],
    ["teacher","Enseignants"],["student","Élèves"],["parent","Parents"],["gestion","Comptabilité"]
  ];
  const cards = items.map(item => {
    const read = reads.has(String(item.id));
    const type = ({information:"Information",important:"Important",payment:"Paiement",academic:"Scolarité",reminder:"Rappel"})[item.notification_type] || "Notification";
    return '<article class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><span class="badge">'+escapeHTML(type)+'</span> '+(read?'<span class="badge badge-success">Lue</span>':'<span class="badge badge-warning">Non lue</span>')+'<h3 style="font-family:Space Grotesk,sans-serif;font-size:17px;margin-top:9px">'+escapeHTML(item.title)+'</h3><p style="color:var(--muted);font-size:12px;margin-top:4px">'+formatDateTime(item.created_at)+'</p></div>'+'</div><div style="white-space:pre-wrap;line-height:1.65;margin-top:13px">'+escapeHTML(item.body)+'</div>'+(item.action_url?'<p style="margin-top:10px"><a href="'+escapeHTML(item.action_url)+'" target="_blank" rel="noopener">Ouvrir le lien associé</a></p>':'')+(!read?'<button class="btn btn-secondary" type="button" data-notification-read="'+escapeHTML(item.id)+'" style="margin-top:13px">Marquer comme lue</button>':'')+'</article>';
  }).join("");
  const form = manager ? '<div class="card" style="margin-bottom:18px"><h3 style="font-family:Space Grotesk,sans-serif;margin-bottom:14px">Envoyer une notification</h3><form id="notification-form"><div class="form-grid"><div><label class="form-label">Destinataire</label><select class="app-input" name="target_role">'+options.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join("")+'</select></div><div><label class="form-label">Type</label><select class="app-input" name="notification_type"><option value="information">Information</option><option value="important">Important</option><option value="payment">Paiement</option><option value="academic">Scolarité</option><option value="reminder">Rappel</option></select></div><div class="full"><label class="form-label">Titre</label><input class="app-input" name="title" maxlength="180" required></div><div class="full"><label class="form-label">Message</label><textarea class="app-textarea" name="body" rows="4" maxlength="8000" required></textarea></div><div class="full"><label class="form-label">Lien associé (facultatif)</label><input class="app-input" name="action_url" type="url" placeholder="https://..."></div></div><p id="notification-form-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p><button class="btn btn-primary" type="submit" style="margin-top:14px">Envoyer la notification</button></form></div>' : "";
  setContent(pageHeader("Notifications","Messages et alertes de votre établissement.")+form+(cards||emptyState("fa-solid fa-bell","Aucune notification","Les notifications destinées à votre compte apparaîtront ici.")));
  getElement("notification-form")?.addEventListener("submit",async event=>{event.preventDefault();await saveNotification(event.currentTarget);});
  document.querySelectorAll("[data-notification-read]").forEach(button=>button.addEventListener("click",()=>markNotificationRead(button.dataset.notificationRead)));
}

async function saveNotification(form) {
  if (!canManageNotifications()) return;
  const data = new FormData(form);
  const schoolId = getCurrentSchoolId();
  const payload = {
    school_id: schoolId,
    target_role: String(data.get("target_role") || "all"),
    title: String(data.get("title") || "").trim(),
    body: String(data.get("body") || "").trim(),
    notification_type: String(data.get("notification_type") || "information"),
    action_url: String(data.get("action_url") || "").trim() || null,
    created_by: currentUser?.id || currentProfile?.id || null
  };
  const errorBox = getElement("notification-form-error");
  try {
    if (!schoolId || !payload.title || !payload.body) throw new Error("Le titre et le message sont obligatoires.");
    if (payload.action_url && !/^https?:\/\//i.test(payload.action_url)) throw new Error("Le lien doit commencer par https:// ou http://.");
    const { error } = await getSupabase().from("school_notifications").insert(payload);
    if (error) throw error;
    await loadData();
    renderNotifications();
  } catch (error) {
    if (errorBox) { errorBox.textContent = error.message || "Envoi impossible."; errorBox.style.display = "block"; }
  }
}

async function markNotificationRead(id) {
  const userId = currentUser?.id || currentProfile?.id;
  if (!userId) return;
  try {
    const { error } = await getSupabase().from("school_notification_reads")
      .upsert({notification_id:id,user_id:userId,read_at:new Date().toISOString()},{onConflict:"notification_id,user_id"});
    if (error) throw error;
    await loadData();
    renderNotifications();
  } catch (error) {
    window.alert(error.message || "Impossible d'enregistrer la lecture.");
  }
}

/* =========================================================
   PROFIL
   ========================================================= */

function renderProfile() {
  const profile =
    currentProfile ||
    currentUser?.profile ||
    {};

  const name =
    currentUser?.name ||
    currentUser?.fullName ||
    [
      profile.first_name,
      profile.last_name
    ]
      .filter(Boolean)
      .join(" ") ||
    currentUser?.email ||
    "Utilisateur";

  const role =
    currentUser?.roleLabel ||
    profile.role ||
    "Utilisateur";

  const initials =
    currentUser?.initials ||
    initialsFromName(name);

  setContent(`
    ${pageHeader(
      "Mon profil",
      "Informations de votre compte DALZON SHULE."
    )}

    <div class="card">

      <div style="
        display:flex;
        align-items:center;
        gap:18px;
        margin-bottom:25px;
      ">

        <div class="avatar"
          style="
            width:65px;
            height:65px;
            font-size:18px;
          "
        >
          ${escapeHTML(initials)}
        </div>

        <div>

          <h2 style="
            font-family:'Space Grotesk',sans-serif;
            font-size:22px;
          ">
            ${escapeHTML(name)}
          </h2>

          <p style="
            color:var(--muted);
            font-size:13px;
            margin-top:4px;
          ">
            ${escapeHTML(role)}
          </p>

        </div>

      </div>

      <div class="form-grid">

        <div>
          <div class="form-label">
            Email
          </div>

          <div class="app-input"
            style="
              display:flex;
              align-items:center;
            "
          >
            ${escapeHTML(
              currentUser?.email ||
              profile.email ||
              "—"
            )}
          </div>
        </div>

        <div>
          <div class="form-label">
            Matricule
          </div>

          <div class="app-input"
            style="
              display:flex;
              align-items:center;
            "
          >
            ${escapeHTML(
              currentUser?.matricule ||
              profile.matricule ||
              "—"
            )}
          </div>
        </div>

        <div>
          <div class="form-label">
            Rôle
          </div>

          <div class="app-input"
            style="
              display:flex;
              align-items:center;
            "
          >
            ${escapeHTML(role)}
          </div>
        </div>

        <div>
          <div class="form-label">
            Classe
          </div>

          <div class="app-input"
            style="
              display:flex;
              align-items:center;
            "
          >
            ${escapeHTML(
              currentUser?.className ||
              profile.class_name ||
              profile.class_id ||
              "—"
            )}
          </div>
        </div>

      </div>

    </div>
  `);
}

/* =========================================================
   NAVIGATION — ÉVÉNEMENTS
   ========================================================= */

function setupNavigation() {
  document
    .querySelectorAll("[data-route]")
    .forEach(button => {

      button.addEventListener(
        "click",
        event => {

          event.preventDefault();

          const route =
            button.dataset.route;

          if (
            route &&
            hasPermission(route)
          ) {
            navigate(route);
          }

        }
      );

    });
}

/* =========================================================
   LOGOUT
   ========================================================= */

function setupLogout() {
  document
    .querySelectorAll(
      '[data-action="logout"]'
    )
    .forEach(button => {

      button.addEventListener(
        "click",
        async event => {

          event.preventDefault();

          try {

            await window.DALZON_AUTH.logout();

          } catch (error) {

            console.error(
              "Erreur déconnexion:",
              error
            );

          }

        }
      );

    });
}

/* =========================================================
   MENU MOBILE
   ========================================================= */

function setupMobileMenu() {
  const mobileMenu = getElement("mobile-menu");
  const sidebar = getElement("sidebar");
  const backdrop = getElement("sidebar-backdrop");
  if (!mobileMenu || !sidebar || mobileMenu.dataset.menuBound === "true") return;
  mobileMenu.dataset.menuBound = "true";

  const closeMenu = () => {
    sidebar.classList.remove("open");
    backdrop?.classList.remove("open");
    mobileMenu.setAttribute("aria-expanded", "false");
    mobileMenu.setAttribute("aria-label", "Ouvrir le menu");
  };
  const openMenu = () => {
    sidebar.classList.add("open");
    backdrop?.classList.add("open");
    mobileMenu.setAttribute("aria-expanded", "true");
    mobileMenu.setAttribute("aria-label", "Fermer le menu");
  };

  // Capture-phase delegation makes the three-dot control reliable on touch screens.
  document.addEventListener("click", event => {
    const trigger = event.target?.closest?.("#mobile-menu");
    if (trigger) {
      event.preventDefault();
      event.stopPropagation();
      sidebar.classList.contains("open") ? closeMenu() : openMenu();
      return;
    }
    if (event.target === backdrop) closeMenu();
    if (sidebar.contains(event.target) && event.target.closest("[data-route], [data-action='logout']")) closeMenu();
  }, true);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) closeMenu();
  });
}

/* =========================================================
   INITIALISATION
   ========================================================= */

async function init(userFromLogin = null) {

  /*
   * Protection contre les doubles initialisations.
   */

  if (initialized) {

    if (userFromLogin) {
      currentUser =
        userFromLogin;

      currentProfile =
        userFromLogin.profile ||
        currentProfile;

      updateTopUser();
      applyRoutePermissions();

      navigate(
        currentRoute ||
        "dashboard"
      );
    }

    return;

  }

  try {

    /*
     * Si l'interface nous donne déjà
     * l'utilisateur connecté, on l'utilise.
     */

    if (userFromLogin) {

      currentUser =
        userFromLogin;

      currentProfile =
        userFromLogin.profile ||
        null;

    } else {

      const auth =
        await loadCurrentUser();

      if (!auth) {
        return;
      }

    }

    /*
     * Chargement des données.
     */

    await loadData();

    /*
     * Interface.
     */

    updateTopUser();

    applyRoutePermissions();

    setupNavigation();

    setupLogout();

    setupMobileMenu();

    initialized = true;

    navigate("dashboard");

    console.log(
      "DALZON SHULE : application initialisée."
    );

  } catch (error) {

    console.error(
      "DALZON SHULE : erreur initialisation application:",
      error
    );

    /*
     * Affichage d'une erreur dans l'application
     * au lieu de laisser une page complètement vide.
     */

    setContent(`
      <div class="card">

        <div style="
          display:flex;
          align-items:flex-start;
          gap:15px;
        ">

          <div class="stat-icon"
            style="
              background:rgba(255,93,115,.10);
              color:#ff7185;
            "
          >
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>

          <div>

            <h2 style="
              font-family:'Space Grotesk',sans-serif;
              font-size:19px;
              margin-bottom:7px;
            ">
              Erreur de chargement
            </h2>

            <p style="
              color:var(--muted);
              font-size:13px;
              line-height:1.6;
            ">
              L'application est connectée,
              mais certaines données n'ont pas pu être chargées.
            </p>

            <button
              class="btn btn-primary"
              id="retry-app"
              style="margin-top:16px;"
            >
              <i class="fa-solid fa-rotate"></i>
              Réessayer
            </button>

          </div>

        </div>

      </div>
    `);

    const retry =
      getElement("retry-app");

    if (retry) {
      retry.addEventListener(
        "click",
        () => {
          initialized = false;
          init(userFromLogin);
        }
      );
    }
  }
}

/* =========================================================
   EXPOSITION GLOBALE
   ========================================================= */

window.DALZON_APP = {
  init,
  navigate,
  renderDashboard,
  renderStudents,
  renderGrades,
  renderCourses,
  renderAttendance,
  renderDocuments,
  renderCalendar,
  renderTeachers,
  renderClasses,
  renderSubjects,
  renderPayments,
  renderFinance,
  renderProfile,
  loadData,
  state
};

/* =========================================================
   IMPORTANT :
   PAS DE DOMContentLoaded INIT ICI.
   
   index.html appelle déjà :
   window.DALZON_APP.init(user)
   
   Cela évite la double initialisation.
   ========================================================= */

// Configuration des trois sceaux propres à chaque établissement.
function renderSchoolSettings() {
  if (!(isAdmin() || isDirection())) { setContent(emptyState('fa-solid fa-lock','Accès réservé','La configuration est réservée à la direction.')); return; }
  const schoolId=getCurrentSchoolId();
  const school=state.schools.find(x=>String(x.id)===String(schoolId))||{};
  if(!schoolId||!school.id){setContent(pageHeader('Mon établissement','Aucun établissement associé à ce compte.'));return;}
  const fields=[
    ['official_seal_url','Sceau officiel de l’école','official_seal_manager','Chef d’établissement'],
    ['studies_seal_url','Sceau de la direction des études','studies_seal_manager','Directeur des études'],
    ['finance_seal_url','Sceau comptabilité / finance','finance_seal_manager','Responsable financier']
  ];
  const sealCards=fields.map(([key,label,manager,title])=>'<div class="card" style="padding:14px"><h3>'+label+'</h3>'+(school[key]?'<img src="'+escapeHTML(school[key])+'" alt="'+label+'" style="width:104px;height:104px;object-fit:contain;background:#fff;border:1px solid #dbe3ec;border-radius:12px;padding:8px">':'<p style="color:var(--muted);font-size:12px">Aucun sceau enregistré</p>')+'<label class="form-label">Image du sceau</label><input class="app-input" type="file" id="'+key+'-file" accept="image/png,image/jpeg,image/webp"><label class="form-label" style="margin-top:8px">'+title+'</label><input class="app-input" name="'+manager+'" value="'+escapeHTML(school[manager]||'')+'" placeholder="Nom complet"></div>').join('');
  setContent(pageHeader('Mon établissement','Informations de l’école, sceaux et responsables.')+'<div class="card"><form id="school-settings-form"><div class="form-grid">'+
    '<div><label class="form-label">Nom officiel</label><input class="app-input" name="name" required value="'+escapeHTML(school.name||'')+'"></div>'+
    '<div><label class="form-label">Nom court</label><input class="app-input" name="short_name" value="'+escapeHTML(school.short_name||'')+'"></div>'+
    '<div><label class="form-label">Province éducationnelle</label><input class="app-input" name="province_educationnelle" value="'+escapeHTML(school.province_educationnelle||school.province||'')+'"></div>'+
    '<div><label class="form-label">Ville</label><input class="app-input" name="city" value="'+escapeHTML(school.city||'')+'"></div>'+
    '<div><label class="form-label">Commune / Territoire</label><input class="app-input" name="commune" value="'+escapeHTML(school.commune||'')+'"></div>'+
    '<div><label class="form-label">Code de l’école</label><input class="app-input" name="school_code" value="'+escapeHTML(school.school_code||'')+'"></div>'+
    '<div><label class="form-label">Téléphone</label><input class="app-input" name="phone" value="'+escapeHTML(school.phone||'')+'"></div>'+
    '<div><label class="form-label">E-mail</label><input class="app-input" name="email" type="email" value="'+escapeHTML(school.email||'')+'"></div>'+
    '<div><label class="form-label">Adresse</label><input class="app-input" name="address" value="'+escapeHTML(school.address||'')+'"></div>'+
    '<div><label class="form-label">Année scolaire</label><input class="app-input" name="current_academic_year" value="'+escapeHTML(school.current_academic_year||getCurrentAcademicYear())+'"></div>'+
    '<div><label class="form-label">Couleur principale</label><input class="app-input" type="color" name="primary_color" value="'+escapeHTML(school.primary_color||'#2589ff')+'"></div>'+
    '<div><label class="form-label">Couleur secondaire</label><input class="app-input" type="color" name="secondary_color" value="'+escapeHTML(school.secondary_color||'#24d18b')+'"></div></div>'+
    '<div style="margin-top:12px"><label class="form-label">Logo de l’établissement</label><input class="app-input" id="school-logo-file" type="file" accept="image/png,image/jpeg,image/webp">'+(school.logo_url?'<img src="'+escapeHTML(school.logo_url)+'" alt="Logo actuel" style="width:64px;height:64px;object-fit:contain;background:#fff;padding:4px;border-radius:8px">':'')+'</div>'+
    '<div style="margin-top:20px"><h2>Sceaux et responsables</h2><div class="cards-grid" style="margin-top:12px">'+sealCards+'</div></div>'+
    '<p id="school-settings-error" style="display:none;color:#ff91a0;margin-top:12px"></p><p id="school-settings-success" style="display:none;color:#24d18b;margin-top:12px"></p><button class="btn btn-primary" type="submit" style="margin-top:14px">Enregistrer</button></form></div>');
  getElement('school-settings-form').addEventListener('submit',async event=>{
    event.preventDefault();const form=new FormData(event.currentTarget);const error=getElement('school-settings-error');const success=getElement('school-settings-success');error.style.display='none';success.style.display='none';
    const payload={name:String(form.get('name')||'').trim(),short_name:String(form.get('short_name')||'').trim()||null,province_educationnelle:String(form.get('province_educationnelle')||'').trim()||null,city:String(form.get('city')||'').trim()||null,commune:String(form.get('commune')||'').trim()||null,school_code:String(form.get('school_code')||'').trim()||null,phone:String(form.get('phone')||'').trim()||null,email:String(form.get('email')||'').trim()||null,address:String(form.get('address')||'').trim()||null,current_academic_year:String(form.get('current_academic_year')||'').trim()||null,primary_color:String(form.get('primary_color')||'#2589ff'),secondary_color:String(form.get('secondary_color')||'#24d18b')};
    fields.forEach(([, ,manager])=>payload[manager]=String(form.get(manager)||'').trim()||null);
    try{const supabase=getSupabase();const logoFile=getElement('school-logo-file')?.files?.[0];if(logoFile){if(!['image/png','image/jpeg','image/webp'].includes(logoFile.type)||logoFile.size>3*1024*1024)throw new Error('Logo PNG, JPG ou WEBP de 3 Mo maximum.');const logoExt=logoFile.type==='image/jpeg'?'jpg':logoFile.type.split('/')[1];const logoPath=String(schoolId)+'/logo-'+Date.now()+'.'+logoExt;const logoUpload=await supabase.storage.from('school-logos').upload(logoPath,logoFile,{upsert:true,contentType:logoFile.type});if(logoUpload.error)throw logoUpload.error;payload.logo_url=supabase.storage.from('school-logos').getPublicUrl(logoPath).data.publicUrl;}for(const [key] of fields){const file=getElement(key+'-file').files[0];if(!file)continue;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>3*1024*1024)throw new Error('Image PNG, JPG ou WEBP de 3 Mo maximum.');const ext=file.type==='image/jpeg'?'jpg':file.type.split('/')[1];const path=String(schoolId)+'/seal-'+key+'-'+Date.now()+'.'+ext;const uploaded=await supabase.storage.from('school-logos').upload(path,file,{upsert:true,contentType:file.type});if(uploaded.error)throw uploaded.error;payload[key]=supabase.storage.from('school-logos').getPublicUrl(path).data.publicUrl;}
      const result=await supabase.from('schools').update(payload).eq('id',schoolId).select('*').maybeSingle();if(result.error)throw result.error;if(!result.data)throw new Error('Aucune école mise à jour : vérifiez les droits Supabase.');state.schools=state.schools.filter(x=>String(x.id)!==String(schoolId)).concat(result.data);success.textContent='Sceaux et responsables enregistrés.';success.style.display='block';
    }catch(err){console.error(err);error.textContent=err.message||'Erreur lors de l’enregistrement.';error.style.display='block';}
  });
}
