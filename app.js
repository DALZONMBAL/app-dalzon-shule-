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
  payments: []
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

    profile: [
      "direction",
      "secretariat",
      "teacher",
      "student",
      "parent",
      "gestion"
    ]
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

  try {
    const { data, error } =
      await supabase
        .from(tableName)
        .select("*");

    if (error) {
      console.error(
        `Erreur chargement ${tableName}:`,
        error
      );

      return [];
    }

    return data || [];

  } catch (error) {
    console.error(
      `Erreur chargement ${tableName}:`,
      error
    );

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
    "payments"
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
  document
    .querySelectorAll("[data-route]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.route === route
      );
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
    profile: "Mon profil"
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

    case "profile":
      renderProfile();
      break;

    default:
      renderDashboard();
  }

  if (
    window.innerWidth <= 900
  ) {
    const sidebar =
      getElement("sidebar");

    if (sidebar) {
      sidebar.classList.remove(
        "open"
      );
    }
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

      <div class="card stat-card">
        <div class="stat-icon">
          <i class="fa-solid fa-users"></i>
        </div>

        <div class="stat-value">
          ${students.length}
        </div>

        <div class="stat-label">
          Élèves
        </div>
      </div>

      <div class="card stat-card">
        <div class="stat-icon">
          <i class="fa-solid fa-chalkboard-user"></i>
        </div>

        <div class="stat-value">
          ${teachers.length}
        </div>

        <div class="stat-label">
          Enseignants
        </div>
      </div>

      <div class="card stat-card">
        <div class="stat-icon">
          <i class="fa-solid fa-school"></i>
        </div>

        <div class="stat-value">
          ${classes.length}
        </div>

        <div class="stat-label">
          Classes
        </div>
      </div>

      <div class="card stat-card">
        <div class="stat-icon">
          <i class="fa-solid fa-book"></i>
        </div>

        <div class="stat-value">
          ${subjects.length}
        </div>

        <div class="stat-label">
          Matières
        </div>
      </div>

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

  const dashboardButton =
    document.querySelector(
      "[data-dashboard-route='students']"
    );

  if (dashboardButton) {
    dashboardButton.addEventListener(
      "click",
      () => navigate("students")
    );
  }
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
          <button
            class="btn btn-primary"
            id="add-student-button"
          >
            <i class="fa-solid fa-user-plus"></i>
            Ajouter un élève
          </button>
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

  if (addButton) {
    addButton.addEventListener(
      "click",
      () => renderStudentForm()
    );
  }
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
              canManageStudents()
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
                  canManageStudents()
                    ? `
                      <td>

                        <div style="
                          display:flex;
                          gap:7px;
                        ">

                          <button
                            class="btn"
                            data-edit-student="${escapeHTML(
                              student.id
                            )}"
                            title="Modifier"
                          >
                            <i class="fa-solid fa-pen"></i>
                          </button>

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

    address:
      formData.get("address")
        ?.toString()
        .trim() || null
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
   NOTES
   ========================================================= */

function canManageGrades() {
  return isAdmin() || isDirection() || isTeacher();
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

function getVisibleGrades() {
  const grades = filterBySchool(state.grades);
  if (isAdmin() || isDirection() || isSecretariat() || isTeacher() || isGestion()) {
    return grades;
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
  const students = getVisibleStudents();
  const canManage = canManageGrades();
  const subjectOptions = filterBySchool(state.subjects).map(subject =>
    `<option value="${escapeHTML(subject.id)}">${escapeHTML(subject.name || subject.title || "Matière")}</option>`
  ).join("");
  const studentOptions = students.map(student =>
    `<option value="${escapeHTML(student.id)}">${escapeHTML(getStudentLabel(student))}</option>`
  ).join("");

  setContent(`
    ${pageHeader(
      "Notes",
      canManage
        ? "Saisir et consulter les résultats scolaires."
        : "Consulter les résultats qui vous concernent.",
      `<button class="btn btn-secondary" type="button" data-open-bulletins><i class="fa-solid fa-file-pdf"></i> Voir les bulletins</button>`
    )}

    ${canManage ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Saisir une note</h3>
        ${students.length && state.subjects.length ? `
          <form id="grade-form">
            <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
              <div>
                <label class="form-label" for="grade-student">Élève</label>
                <select class="app-input" id="grade-student" name="student_id" required><option value="">Choisir un élève</option>${studentOptions}</select>
              </div>
              <div>
                <label class="form-label" for="grade-subject">Matière</label>
                <select class="app-input" id="grade-subject" name="subject_id" required><option value="">Choisir une matière</option>${subjectOptions}</select>
              </div>
              <div>
                <label class="form-label" for="grade-score">Note obtenue</label>
                <input class="app-input" id="grade-score" name="score" type="number" step="0.01" required placeholder="Ex. 14">
              </div>
              <div>
                <label class="form-label" for="grade-coefficient">Coefficient</label>
                <input class="app-input" id="grade-coefficient" name="coefficient" type="number" min="0.01" step="0.01" value="1" required>
              </div>
              <div>
                <label class="form-label" for="grade-date">Date</label>
                <input class="app-input" id="grade-date" name="date" type="date" value="${new Date().toISOString().slice(0,10)}" required>
              </div>
            </div>
            <p id="grade-form-error" role="alert" style="display:none;color:#ff91a0;margin-top:10px"></p>
            <button class="btn btn-primary" type="submit" style="margin-top:14px"><i class="fa-solid fa-floppy-disk"></i> Enregistrer la note</button>
          </form>
        ` : `<p style="color:var(--muted)">Ajoutez d'abord au moins un élève et une matière.</p>`}
      </div>
    ` : ""}

    <div class="card">
      ${grades.length ? `
        <div class="table-container">
          <table>
            <thead><tr><th>Élève</th><th>Matière</th><th>Note</th><th>Coefficient</th><th>Date</th></tr></thead>
            <tbody>
              ${grades.slice().sort((a,b) => String(b.date || b.created_at || "").localeCompare(String(a.date || a.created_at || ""))).map(grade => {
                const student = students.find(item => String(item.id) === String(grade.student_id));
                return `<tr>
                  <td>${escapeHTML(grade.student_name || (student ? getStudentLabel(student) : "Élève"))}</td>
                  <td>${escapeHTML(grade.subject_name || getSubjectLabel(grade.subject_id))}</td>
                  <td><span class="badge">${escapeHTML(grade.score ?? grade.note ?? "—")}</span></td>
                  <td>${escapeHTML(grade.coefficient ?? "1")}</td>
                  <td>${formatDate(grade.date || grade.created_at)}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : emptyState("fa-solid fa-graduation-cap","Aucune note disponible","Les notes autorisées pour votre compte apparaîtront ici.")}
    </div>
  `);

  const form = getElement("grade-form");
  if (form) form.addEventListener("submit", async event => {
    event.preventDefault();
    await saveGrade(form);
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
  const errorBox = getElement("grade-form-error");

  if (!studentId || !subjectId || !Number.isFinite(score) || !Number.isFinite(coefficient) || coefficient <= 0 || !date) {
    if (errorBox) {
      errorBox.textContent = "Vérifiez l'élève, la matière, la note, le coefficient et la date.";
      errorBox.style.display = "block";
    }
    return;
  }

  const sample = state.grades[0] || {};
  const scoreColumn = Object.prototype.hasOwnProperty.call(sample, "note") &&
    !Object.prototype.hasOwnProperty.call(sample, "score") ? "note" : "score";
  const payload = {
    student_id: studentId,
    subject_id: subjectId,
    [scoreColumn]: score,
    coefficient,
    date
  };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const { error } = await getSupabase().from("grades").insert(payload);
    if (error) throw error;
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

function renderBulletins() {
  const students = getVisibleStudents();
  const isPersonal = isStudent() || isParent();
  const studentOptions = students.map(student =>
    '<option value="' + escapeHTML(student.id) + '">' + escapeHTML(getStudentLabel(student)) + '</option>'
  ).join("");

  // Maxima reproduits depuis le modèle de bulletin transmis.
  // Colonnes par branche : max S1, max examen S1, total S1,
  // max S2, max examen S2, total S2, total général.
  const domains = [
    { title:"DOMAINE DES SCIENCES", groups:[
      { title:"Sous-domaine des mathématiques", rows:[
        ["Algèbre, Stat. & Analy.",30,60,120,30,60,120,240],
        ["Géométrie",20,40,80,20,40,80,160],
        ["Trigo. & Statistiques",10,20,40,10,20,40,80],
        ["Dessin scientifique",10,20,40,10,20,40,80]
      ]},
      { title:"Sous-domaine des Sciences de la Vie et de la Terre", rows:[
        ["Biologie générale",20,40,80,20,40,80,160],
        ["Systématique et jardin.",20,40,80,20,40,80,160],
        ["Géologie / Ecologie",20,40,80,20,40,80,160]
      ]},
      { title:"Sous-domaine des Sciences Physiques, Technologie et TIC", rows:[
        ["Chimie",30,60,120,30,60,120,240],
        ["Physique",30,60,120,30,60,120,240],
        ["Tech. d'Info et Com (TIC)",10,20,40,10,20,40,80]
      ]}
    ]},
    { title:"DOMAINE DES LANGUES", groups:[{ title:"", rows:[
      ["Français",50,100,200,50,100,200,400],
      ["Anglais",30,60,120,40,80,160,320]
    ]}]},
    { title:"DOMAINE DE L'UNIVERS SOCIAL ET ENVIRONNEMENT", groups:[{ title:"", rows:[
      ["Ed. civ. & morale",10,20,40,10,20,40,80],
      ["Géographie",20,40,80,20,40,80,160],
      ["Histoire",20,40,80,20,40,80,160],
      ["Education à la vie (1)",10,20,40,10,20,40,80],
      ["Philosophie",20,40,80,20,40,80,160],
      ["Religion (1)",10,20,40,10,20,40,80]
    ]}]},
    { title:"DOMAINE DU DEVELOPPEMENT PERSONNEL", groups:[{ title:"", rows:[
      ["Educat. phys. & sport.",10,20,40,10,20,40,80]
    ]}]}
  ];

  const schoolFor = student => state.schools.find(item =>
    String(item.id) === String(student.school_id || getCurrentSchoolId())
  ) || state.schools[0] || {};
  const classFor = student => state.classes.find(item => String(item.id) === String(student.class_id)) || {};
  const n = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const fmt = value => Number(value).toLocaleString("fr-FR",{maximumFractionDigits:2});
  const blank = '<td class="mark-cell"></td>';
  const cell = value => '<td class="maximum-cell">' + value + '</td>';

  const getSubjectGrades = (student, subjectName) => {
    const wanted = subjectName.toLocaleLowerCase("fr");
    return getVisibleGrades().filter(grade => {
      if (String(grade.student_id) !== String(student.id)) return false;
      const label = String(grade.subject_name || getSubjectLabel(grade.subject_id) || "").toLocaleLowerCase("fr");
      return label === wanted || label.includes(wanted) || wanted.includes(label);
    });
  };
  const gradePeriod = grade => {
    const raw = String(grade.period || grade.term || grade.trimester || grade.periode || grade.type || grade.assessment_type || "").toLocaleLowerCase("fr");
    const match = raw.match(/[1-4]/);
    return match ? Number(match[0]) : 0;
  };
  const gradeIsExam = grade => /exam|examen|composition|compo/i.test(String(grade.type || grade.assessment_type || grade.category || grade.kind || ""));
  const scoreOf = grade => {
    const value = Number(String(grade.score ?? grade.note ?? "").replace(",","."));
    return Number.isFinite(value) ? value : null;
  };
  const scoresFor = (student, subjectName) => {
    const grades = getSubjectGrades(student,subjectName);
    const periods = [1,2,3,4].map(period => grades.filter(g => gradePeriod(g) === period && !gradeIsExam(g)).reduce((sum,g) => sum + (scoreOf(g) ?? 0),0));
    const exams = [1,2].map(semester => grades.filter(g => gradeIsExam(g) && (gradePeriod(g) === semester || gradePeriod(g) === 0)).reduce((sum,g) => sum + (scoreOf(g) ?? 0),0));
    return {periods,exams,hasAny:grades.length>0};
  };
  const sum = (arr,index) => arr.reduce((total,row) => total + row[index],0);

  const makeBulletin = student => {
    const school = schoolFor(student);
    const klass = classFor(student);
    const schoolName = school.name || school.school_name || "";
    const province = school.province_educationnelle || school.educational_province || "";
    const city = school.city || school.ville || "";
    const commune = school.commune || school.territory || "";
    const schoolCode = school.code || school.school_code || "";
    const className = student.class_name || klass.name || klass.class_name || "";
    const birth = student.birth_date || student.date_of_birth || "";
    const sex = student.sex || student.gender || "";
    const matricule = student.matricule || student.registration_number || "";
    const permanent = student.permanent_number || student.perm_number || "";

    let grandS1 = 0, grandS2 = 0, grandGeneral = 0;
    let maxS1 = 0, maxExamS1 = 0, maxTotalS1 = 0, maxS2 = 0, maxExamS2 = 0, maxTotalS2 = 0, maxGrand = 0;
    const domainRows = domains.map(domain => {
      let html = '<tr><th class="domain-row" colspan="14">' + escapeHTML(domain.title) + '</th></tr>';
      domain.groups.forEach(group => {
        if (group.title) html += '<tr><th class="subdomain-row" colspan="14">' + escapeHTML(group.title) + '</th></tr>';
        const groupRows = [];
        group.rows.forEach(row => {
          const marks = scoresFor(student,row[0]);
          const p1 = marks.periods[0], p2 = marks.periods[1], p3 = marks.periods[2], p4 = marks.periods[3];
          const e1 = marks.exams[0], e2 = marks.exams[1];
          const s1 = p1+p2+e1, s2 = p3+p4+e2;
          const general = s1+s2;
          groupRows.push(row);
          grandS1 += s1; grandS2 += s2; grandGeneral += general;
          maxS1 += row[1]; maxExamS1 += row[2]; maxTotalS1 += row[3];
          maxS2 += row[4]; maxExamS2 += row[5]; maxTotalS2 += row[6]; maxGrand += row[7];
          const display = (value,enabled) => enabled && value !== 0 ? fmt(value) : "";
          html += '<tr><td class="subject-cell">' + escapeHTML(row[0]) + '</td>' +
            cell(row[1]) + '<td class="mark-cell">' + display(p1,marks.hasAny) + '</td>' +
            '<td class="mark-cell">' + display(p2,marks.hasAny) + '</td>' + cell(row[2]) +
            '<td class="maximum-cell">' + display(s1,marks.hasAny) + '</td>' +
            cell(row[4]) + '<td class="mark-cell">' + display(p3,marks.hasAny) + '</td>' +
            '<td class="mark-cell">' + display(p4,marks.hasAny) + '</td>' + cell(row[5]) +
            '<td class="maximum-cell">' + display(s2,marks.hasAny) + '</td>' +
            '<td class="maximum-cell">' + display(general,marks.hasAny) + '</td>' + blank + blank + '</tr>';
        });
        const totals = [1,2,3,4,5,6,7].map(index => sum(groupRows,index));
        html += '<tr class="subtotal-row"><th>Sous - Total</th>' +
          cell(totals[0]) + blank + blank + cell(totals[1]) + cell(totals[2]) +
          cell(totals[3]) + blank + blank + cell(totals[4]) + cell(totals[5]) +
          cell(totals[6]) + blank + blank + '</tr>';
      });
      return html;
    }).join("");

    const pct = maxGrand ? grandGeneral/maxGrand*100 : 0;
    const year = state.school_year || state.current_school_year || "2024 - 2025";
    const svgFlag = '<svg class="rdc-flag" viewBox="0 0 160 105" role="img" aria-label="Drapeau de la République démocratique du Congo"><rect width="160" height="105" fill="#007fff"/><path d="M-12 91 L145 -8 L172 12 L15 111 Z" fill="#f7d618" stroke="#f7d618" stroke-width="2"/><path d="M-8 100 L151 0 L164 13 L5 113 Z" fill="#ce1021"/><path d="M25 7 L30 19 L43 19 L33 27 L37 40 L25 32 L13 40 L17 27 L7 19 L20 19 Z" fill="#f7d618"/></svg>';
    const svgSeal = '<svg class="rdc-seal" viewBox="0 0 120 120" role="img" aria-label="Sceau institutionnel de la République démocratique du Congo"><circle cx="60" cy="60" r="56" fill="#fff" stroke="#263c78" stroke-width="3"/><circle cx="60" cy="60" r="48" fill="#f7f4e9" stroke="#d6a52c" stroke-width="2"/><path d="M60 22 L88 38 L82 79 L60 98 L38 79 L32 38 Z" fill="#174b9a" stroke="#d8b33d" stroke-width="2"/><path d="M60 33 L70 48 L60 63 L50 48 Z" fill="#f3c63c"/><path d="M40 72 Q60 61 80 72 L76 83 L44 83 Z" fill="#fff"/><path d="M47 87 Q60 94 73 87" fill="none" stroke="#d21f32" stroke-width="4"/><text x="60" y="13" text-anchor="middle" font-size="6" fill="#263c78" font-weight="bold">REPUBLIQUE DEMOCRATIQUE</text><text x="60" y="113" text-anchor="middle" font-size="7" fill="#263c78" font-weight="bold">DU CONGO</text></svg>';

    return '<section class="official-bulletin">' +
      '<header class="official-head"><div class="flag-wrap">' + svgFlag + '</div>' +
      '<div class="official-heading"><strong>REPUBLIQUE DEMOCRATIQUE DU CONGO</strong><br>MINISTERE DE L’EDUCATION NATIONALE<br>ET NOUVELLE CITOYENNETE</div>' +
      '<div class="seal-wrap">' + svgSeal + '</div></header>' +
      '<div class="id-line"><b>N° ID.</b><span>' + escapeHTML(matricule) + '</span></div>' +
      '<div class="province-line"><b>PROVINCE EDUCATIONNELLE :</b> ' + escapeHTML(province) + '</div>' +
      '<div class="identity-grid"><div><p><b>VILLE :</b> ' + escapeHTML(city) + '</p><p><b>COMMUNE /TER (1) :</b> ' + escapeHTML(commune) + '</p><p><b>ECOLE :</b> ' + escapeHTML(schoolName) + '</p><p><b>CODE :</b> ' + escapeHTML(schoolCode) + '</p></div>' +
      '<div><p><b>ELEVE :</b> ' + escapeHTML(getStudentLabel(student)) + ' <b>SEXE :</b> ' + escapeHTML(sex) + '</p><p><b>NE (E) A :</b> ' + escapeHTML(student.birth_place || student.place_of_birth || "") + ' <b>LE</b> ' + escapeHTML(birth ? formatDate(birth) : "") + '</p><p><b>CLASSE :</b> ' + escapeHTML(className) + '</p><p><b>N° PERM.</b> ' + escapeHTML(permanent) + '</p></div></div>' +
      '<div class="bulletin-title">BULLETIN DE LA 4ème ANNEE DES HUMANITES SCIENTIFIQUES <span>ANNEE SCOLAIRE 2024 - 2025</span></div>' +
      '<table class="official-table"><colgroup><col class="branch-col"><col span="13"></colgroup><thead>' +
      '<tr><th rowspan="3">BRANCHES</th><th colspan="5">PREMIER SEMESTRE</th><th colspan="5">SECOND SEMESTRE</th><th rowspan="3">TOTAL<br>GENERAL</th><th colspan="2" rowspan="2">EXAMEN DE<br>REPECHAGE</th></tr>' +
      '<tr><th rowspan="2">MAX.</th><th colspan="2">TRAVAUX<br>JOURNAL.</th><th rowspan="2">MAX. EXAM.</th><th rowspan="2">TOTAL</th><th rowspan="2">MAX</th><th colspan="2">TRAVAUX<br>JOURNAL</th><th rowspan="2">MAX. EXAM.</th><th rowspan="2">TOTAL</th></tr>' +
      '<tr><th>1ère P.</th><th>2e P.</th><th>3e P.</th><th>4e P.</th><th>%</th><th>Sign. Prof.</th></tr></thead><tbody>' + domainRows +
      '<tr class="summary-row"><th>MAXIMA GENERAUX</th>' + cell(maxS1) + blank + blank + cell(maxExamS1) + cell(maxTotalS1) + cell(maxS2) + blank + blank + cell(maxExamS2) + cell(maxTotalS2) + cell(maxGrand) + blank + blank + '</tr>' +
      '<tr class="summary-row"><th>TOTAUX</th>' + cell(fmt(grandS1)) + blank + blank + blank + cell(fmt(grandS1)) + cell(fmt(grandS2)) + blank + blank + blank + cell(fmt(grandS2)) + cell(fmt(grandGeneral)) + blank + blank + '</tr>' +
      '<tr class="summary-row"><th>POURCENTAGE</th><td colspan="5">' + (maxTotalS1 ? fmt(grandS1/maxTotalS1*100) + " %" : "") + '</td><td colspan="5">' + (maxTotalS2 ? fmt(grandS2/maxTotalS2*100) + " %" : "") + '</td><td>' + (maxGrand ? fmt(pct) + " %" : "") + '</td><td colspan="2"></td></tr>' +
      '<tr class="summary-row"><th>PLACE / NBRE D’ELEVES</th><td colspan="11"></td><td colspan="2"></td></tr>' +
      '<tr class="summary-row"><th>APPLICATION</th><td colspan="11"></td><td colspan="2"></td></tr>' +
      '<tr class="summary-row"><th>CONDUITE</th><td colspan="11"></td><td colspan="2"></td></tr>' +
      '<tr class="summary-row"><th>SIGNATURE</th><td colspan="11"></td><td colspan="2"></td></tr>' +
      '</tbody></table>' +
      '<div class="official-bottom"><div>- PASSE (1)<br>- DOUBLE (1)<br>LE....../......./20......</div><div>Chef d’Etablissement<br>Sceau de l’Ecole</div></div>' +
      '<div class="official-foot"><p>- L’élève ne pourra passer dans la classe supérieure s’il n’a subi avec succès un examen de repêchage en ...........................................................................................................(1)</p><p>- L’élève passe dans la classe supérieure (1)</p><p>- L’élève double la classe (1)</p><p>Fait à ................................................, le ....../......./20......</p><p>(1) Biffer la mention inutile.</p><p>Note importante : Le bulletin est sans valeur s’il est raturé ou surchargé</p><div class="signature-line">Signature de l’élève <span>Sceau de l’Ecole</span> Chef d’Etablissement</div><small>IGE/P.S./012</small><p class="legal-note">Interdiction formelle de reproduire ce bulletin sous peine des sanctions prévues par la loi.</p></div>' +
      '</section>';
  };

  const css = '@page{size:A4 portrait;margin:5mm}*{box-sizing:border-box}.official-bulletin{width:100%;max-width:210mm;margin:0 auto;background:#fff;color:#111;border:2px solid #222;padding:3px;font-family:"Times New Roman",serif;font-size:6.7px;line-height:1.08}.official-head{height:73px;border:1px solid #222;display:grid;grid-template-columns:31% 1fr 17%;align-items:center;text-align:center}.flag-wrap{padding:3px}.rdc-flag{width:100%;height:62px;display:block;border:1px solid #222}.official-heading{font-size:10px;line-height:1.5;font-weight:bold}.official-heading strong{font-size:14px;white-space:nowrap}.seal-wrap{padding:3px}.rdc-seal{width:64px;height:64px;max-width:100%;display:block;margin:auto}.id-line,.province-line{border:1px solid #222;padding:4px;min-height:17px}.id-line{display:flex;gap:8px}.identity-grid{display:grid;grid-template-columns:1fr 1.08fr;border:1px solid #222}.identity-grid>div{padding:3px 5px;border-right:1px solid #222}.identity-grid p{margin:6px 0;min-height:10px}.bulletin-title{border:1px solid #222;text-align:center;font-weight:bold;font-size:9px;padding:5px 2px;white-space:nowrap}.bulletin-title span{float:right;font-size:8px}.official-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:6px}.official-table col.branch-col{width:17%}.official-table th,.official-table td{border:1px solid #222;text-align:center;vertical-align:middle;padding:1px;height:12px;overflow:hidden}.official-table th:first-child,.official-table td:first-child{text-align:left}.official-table th{font-weight:bold}.official-table .domain-row{background:#9fc4eb;text-align:center;font-size:7px;height:15px}.official-table .subdomain-row{background:#d4e5f6;text-align:center;height:13px}.official-table .subject-cell{font-weight:normal;white-space:nowrap}.official-table .maximum-cell{font-weight:bold}.official-table .mark-cell{height:12px}.official-table .subtotal-row th,.official-table .summary-row th{font-weight:bold;text-align:left}.official-table .subtotal-row{background:#fff}.official-table .summary-row td{height:17px}.official-bottom{display:flex;justify-content:space-between;border:1px solid #222;padding:6px;font-size:7px;min-height:34px}.official-foot{border:1px solid #222;padding:5px;font-size:6.5px;min-height:78px}.official-foot p{margin:4px 0}.signature-line{display:flex;justify-content:space-between;margin-top:8px;font-weight:bold}.official-foot small{float:right}.legal-note{text-align:center;font-style:italic;font-size:6px}@media print{body{margin:0;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}.official-bulletin{max-width:none;width:100%;break-inside:avoid}}';

  setContent(pageHeader("Bulletins scolaires","Reproduction du modèle de bulletin transmis.") +
    '<div class="card" style="margin-bottom:18px"><form id="bulletin-filter-form"><div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px"><div><label class="form-label" for="bulletin-student">Élève</label><select class="app-input" id="bulletin-student" name="student_id" ' + (isPersonal ? "disabled" : "required") + '>' + (isPersonal ? "" : '<option value="">Choisir un élève</option>') + studentOptions + '</select></div></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-primary" type="submit"><i class="fa-solid fa-eye"></i> Afficher le bulletin</button><button class="btn btn-secondary" type="button" id="print-bulletin" disabled><i class="fa-solid fa-file-pdf"></i> Imprimer / PDF</button></div></form></div><div id="bulletin-preview"></div>');
  const form = getElement("bulletin-filter-form");
  const printButton = getElement("print-bulletin");
  const preview = getElement("bulletin-preview");
  let currentStudent = null;
  const build = () => {
    const data = new FormData(form);
    const id = String(data.get("student_id") || (isPersonal && students[0] ? students[0].id : "")).trim();
    currentStudent = students.find(item => String(item.id) === id) || null;
    if (!currentStudent) {
      preview.innerHTML = emptyState("fa-solid fa-file-circle-exclamation","Élève non sélectionné","Sélectionnez un élève associé à votre compte.");
      printButton.disabled = true;
      return;
    }
    preview.innerHTML = '<style>' + css + '</style>' + makeBulletin(currentStudent);
    printButton.disabled = false;
  };
  if (form) form.addEventListener("submit",event=>{event.preventDefault();build();});
  if (isPersonal && students.length) build();
  if (printButton) printButton.addEventListener("click",()=>{
    if (!currentStudent) return;
    const popup = window.open("","_blank");
    if (!popup) { window.alert("Autorisez les fenêtres contextuelles pour imprimer le bulletin."); return; }
    popup.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bulletin scolaire</title><style>body{font-family:"Times New Roman",serif;margin:0;padding:0}' + css + '</style></head><body>' + makeBulletin(currentStudent) + '<script>window.onload=()=>window.print()<\/script></body></html>');
    popup.document.close();
  });
}

function renderUsers() {
  if (!isAdmin()) {
    setContent(emptyState("fa-solid fa-lock","Accès réservé","Seul l'administrateur peut gérer les comptes."));
    return;
  }

  const profiles = filterBySchool(state.profiles);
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
          <div id="account-student-link" style="grid-column:1/-1;display:none"><label class="form-label" for="account-student-ids">Associer à un ou plusieurs élèves</label><select class="app-input" id="account-student-ids" name="linked_student_ids" multiple size="4">${filterBySchool(state.students).map(student => `<option value="${escapeHTML(student.id)}">${escapeHTML(getStudentLabel(student))}</option>`).join("")}</select><small style="color:var(--muted)">Pour un compte élève, sélectionnez un seul élève. Pour un parent, vous pouvez sélectionner plusieurs enfants.</small></div>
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
  const refreshLinkFields = () => {
    const role = normalizeRole(roleSelect?.value);
    if (studentLink) studentLink.style.display = role === "student" || role === "parent" ? "block" : "none";
    if (teacherLink) teacherLink.style.display = role === "teacher" ? "block" : "none";
  };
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
  const courses =
    filterBySchool(
      state.courses
    );

  setContent(`
    ${pageHeader(
      "Cours",
      "Cours et contenus pédagogiques."
    )}

    <div class="cards-grid">

      ${
        courses.length
          ? courses
              .map(course => `
                <div class="card">

                  <div class="stat-icon">
                    <i class="fa-solid fa-book-open"></i>
                  </div>

                  <h3 style="
                    font-family:'Space Grotesk',sans-serif;
                    font-size:17px;
                    margin-bottom:7px;
                  ">
                    ${escapeHTML(
                      course.title ||
                      course.name ||
                      "Cours"
                    )}
                  </h3>

                  <p style="
                    color:var(--muted);
                    font-size:13px;
                    line-height:1.5;
                  ">
                    ${escapeHTML(
                      course.description ||
                      "Aucune description disponible."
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
                "fa-solid fa-book-open",
                "Aucun cours",
                "Aucun cours n'est actuellement disponible."
              )}
            </div>
          `
      }

    </div>
  `);
}

/* =========================================================
   PRÉSENCES
   ========================================================= */

function canRecordAttendance() {
  return isAdmin() || isDirection() || isSecretariat() || isTeacher();
}

function renderAttendance() {
  const personalView = isStudent() || isParent();
  const students = getVisibleStudents();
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
              <div>
                <label class="form-label" for="attendance-student">Élève</label>
                <select class="app-input" id="attendance-student" name="student_id" required>
                  <option value="">Choisir un élève</option>
                  ${students.map(student => {
                    const label = [student.first_name,student.last_name].filter(Boolean).join(" ") || student.name || student.matricule || "Élève";
                    return `<option value="${escapeHTML(student.id)}">${escapeHTML(label)}</option>`;
                  }).join("")}
                </select>
              </div>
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

  const payload = { student_id: studentId, date, status, note: note || null };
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
            <label class="form-label">Niveau / section</label>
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
  const payload = { [nameColumn]: className, level: level || null, teacher_id: teacherId || null };
  const schoolId = getCurrentSchoolId();
  if (schoolId) payload.school_id = schoolId;

  try {
    const result = existingClass
      ? await supabase.from("classes").update(payload).eq("id", existingClass.id)
      : await supabase.from("classes").insert(payload);

    if (result.error) throw result.error;
    await loadData();
    renderClasses();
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
      <div style="display:flex;justify-content:flex-end;margin:0 0 16px">
        <button class="btn btn-primary" id="add-subject-btn" type="button">
          <i class="fa-solid fa-plus"></i> Ajouter une matière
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
  const canManage = canManagePayments();

  setContent(`
    ${pageHeader("Paiements","Suivi des frais et paiements scolaires.")}
    ${canManage ? `
      <div class="card" style="margin-bottom:18px">
        <h3 style="font-family:'Space Grotesk',sans-serif;margin-bottom:14px">Enregistrer un paiement</h3>
        ${students.length ? `
          <form id="payment-form">
            <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
              <div><label class="form-label" for="payment-student">Élève</label><select class="app-input" id="payment-student" name="student_id" required><option value="">Choisir un élève</option>${students.map(student => `<option value="${escapeHTML(student.id)}">${escapeHTML(getStudentLabel(student))}</option>`).join("")}</select></div>
              <div><label class="form-label" for="payment-amount">Montant</label><input class="app-input" id="payment-amount" name="amount" type="number" min="0.01" step="0.01" required></div>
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
          <thead><tr><th>Élève</th><th>Montant</th><th>Devise</th><th>Statut</th><th>Date</th></tr></thead>
          <tbody>${payments.slice().sort((a,b) => String(b.created_at || b.date || "").localeCompare(String(a.created_at || a.date || ""))).map(payment => {
            const student = students.find(item => String(item.id) === String(payment.student_id));
            const status = String(payment.status || payment.statut || "").toLowerCase();
            const success = status.includes("paid") || status.includes("payé") || status.includes("complete");
            const label = payment.student_name || (student ? getStudentLabel(student) : payment.student_id || "—");
            return `<tr><td>${escapeHTML(label)}</td><td>${escapeHTML(payment.amount ?? "—")}</td><td>${escapeHTML(payment.currency || "—")}</td><td><span class="badge ${success ? "badge-success" : "badge-warning"}">${escapeHTML(payment.status || payment.statut || "—")}</span></td><td>${formatDate(payment.created_at || payment.date)}</td></tr>`;
          }).join("")}</tbody>
        </table></div>
      ` : emptyState("fa-solid fa-wallet","Aucun paiement","Les paiements autorisés pour votre compte apparaîtront ici.")}
    </div>
  `);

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

  const payload = { student_id: studentId, amount, currency, status };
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
  const mobileMenu =
    getElement("mobile-menu");

  const sidebar =
    getElement("sidebar");

  if (
    !mobileMenu ||
    !sidebar
  ) {
    return;
  }

  if (
    mobileMenu.dataset
      .dalzonReady === "true"
  ) {
    return;
  }

  mobileMenu.dataset
    .dalzonReady = "true";

  mobileMenu.addEventListener(
    "click",
    event => {

      event.stopPropagation();

      sidebar.classList.toggle(
        "open"
      );

    }
  );

  document.addEventListener(
    "click",
    event => {

      if (
        window.innerWidth > 900
      ) {
        return;
      }

      if (
        !sidebar.contains(
          event.target
        ) &&
        !mobileMenu.contains(
          event.target
        )
      ) {
        sidebar.classList.remove(
          "open"
        );
      }

    }
  );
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
