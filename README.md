# TaskMaster Pro — Smart Task Management System

A full-stack Java web application for creating, updating, and tracking tasks,
with secure authentication, a real-time synced kanban board, and a responsive UI.

**Stack:** Java 17 · Spring Boot 3 · Spring Security (JWT) · Spring Data JPA ·
H2 database (file-based, zero setup) · WebSocket/STOMP for real-time updates ·
Vanilla HTML/CSS/JS frontend (no build step, no Node required).

---

## Features

- **User authentication & authorization** — register/login with JWT tokens;
  every task is private to the account that owns it.
- **Full CRUD** — create, read, update, delete tasks with title, description,
  priority, status, and due date.
- **Real-time updates** — changes broadcast over WebSocket (STOMP), so if you
  open the app in two tabs/devices on the same account, both stay in sync
  instantly, no refresh needed.
- **Kanban board UI** — drag tasks between To-do / In Progress / Done, filter
  by priority, search by keyword, live stats in the sidebar.
- **Responsive design** — works on desktop, tablet, and mobile.

---

## 1. Prerequisites

You need these installed locally:

| Tool | Version | Check with |
|---|---|---|
| JDK | 17 or newer | `java -version` |
| Maven | 3.8+ (or use the IDE's bundled Maven) | `mvn -version` |
| VS Code | latest | — |

In VS Code, install the **Extension Pack for Java** and **Spring Boot
Extension Pack** (the project's `.vscode/extensions.json` will prompt you to
install these automatically when you open the folder).

> No Node.js, npm, or database server installation is required. The frontend
> is plain HTML/CSS/JS served directly by Spring Boot, and the database is an
> embedded H2 file created automatically on first run.

---

## 2. Run it — Option A: VS Code (recommended)

1. Open the `taskmaster-pro` folder in VS Code (`File → Open Folder…`).
2. Wait for the Java extension to finish indexing (status bar shows progress).
3. Open `src/main/java/com/taskmaster/TaskMasterProApplication.java`.
4. Click **Run** (the ▶ button above `main`) — or press `F5` to use the
   included launch configuration.
5. Wait for the console to print:
   ```
   TaskMaster Pro is running!
   Open your browser at: http://localhost:8080
   ```
6. Open **http://localhost:8080** in your browser.

## 2. Run it — Option B: command line

```bash
# macOS / Linux
./run.sh

# Windows
run.bat
```

This runs `mvn clean package` then launches the built jar. Or do it manually:

```bash
mvn clean package -DskipTests
java -jar target/taskmaster-pro.jar
```

Then visit **http://localhost:8080**.

---

## 3. Using the app

1. On the landing screen, click **Create account** and sign up.
2. You'll land on the mission board. Click **+ New task** to add your first
   task — set a title, priority, status, and optional due date.
3. Drag cards between columns to change status, or click a card to edit/delete it.
4. Open the same URL in a second browser tab while signed in — create or move
   a task in one tab and watch it appear instantly in the other (real-time
   sync via WebSocket).

---

## 4. Project structure

```
taskmaster-pro/
├── pom.xml                          Maven build file
├── run.sh / run.bat                 One-command start scripts
├── src/main/java/com/taskmaster/
│   ├── TaskMasterProApplication.java
│   ├── config/                      Security & WebSocket configuration
│   ├── security/                    JWT util, filter, user details service
│   ├── model/                       JPA entities (User, Task) + enums
│   ├── repository/                  Spring Data JPA repositories
│   ├── dto/                         Request/response objects
│   ├── service/                     Business logic (incl. real-time broadcast)
│   ├── controller/                  REST endpoints (/api/auth, /api/tasks)
│   └── exception/                   Centralized error handling
└── src/main/resources/
    ├── application.properties       Server, DB, JWT configuration
    └── static/                      Frontend (index.html, css/, js/)
```

---

## 5. REST API reference

All `/api/tasks/**` endpoints require header: `Authorization: Bearer <token>`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account → returns JWT |
| POST | `/api/auth/login` | Log in → returns JWT |
| GET | `/api/tasks` | List your tasks |
| GET | `/api/tasks/stats` | Counts by status |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/{id}` | Update a task |
| PATCH | `/api/tasks/{id}/status` | Update only the status (body: `{"status":"DONE"}`) |
| DELETE | `/api/tasks/{id}` | Delete a task |

WebSocket: connect to `ws://localhost:8080/ws` (SockJS), then subscribe to
`/topic/tasks/{yourUserId}` to receive `CREATED` / `UPDATED` / `DELETED` events.

Task `status` values: `TODO`, `IN_PROGRESS`, `DONE`
Task `priority` values: `LOW`, `MEDIUM`, `HIGH`, `URGENT`

---

## 6. Configuration

Edit `src/main/resources/application.properties`:

- `server.port` — change the port (default `8080`)
- `app.jwt.secret` — **change this before deploying to production**
- `app.jwt.expiration-ms` — token lifetime in milliseconds (default 24h)
- `spring.datasource.url` — points to a local H2 file under `./data/`;
  swap for PostgreSQL/MySQL by changing the driver, URL, and adding the
  corresponding JDBC dependency to `pom.xml` if you outgrow H2.

---

## 7. Deploying

The app packages into a single self-contained jar, so most deployment
targets just need: `java -jar taskmaster-pro.jar`.

**Build the production jar:**
```bash
mvn clean package -DskipTests
# output: target/taskmaster-pro.jar
```

**Run it anywhere with a JDK 17+ runtime:**
```bash
java -jar taskmaster-pro.jar --server.port=8080
```

**Common hosting options:**
- **Render / Railway / Fly.io** — push the repo, set the start command to
  `java -jar target/taskmaster-pro.jar`, and set `PORT`/`server.port` env var.
- **Docker** — minimal example:
  ```dockerfile
  FROM eclipse-temurin:17-jre
  WORKDIR /app
  COPY target/taskmaster-pro.jar app.jar
  EXPOSE 8080
  ENTRYPOINT ["java", "-jar", "app.jar"]
  ```
- **A VM / VPS** — copy the jar over, run it with `systemd` or `nohup java -jar ...`.

Before going live, change `app.jwt.secret` in `application.properties` (or
override it with an environment variable / `--app.jwt.secret=...` flag), and
consider switching from H2 to PostgreSQL/MySQL for durability under load.

---

## 8. Troubleshooting

- **Port 8080 already in use** — change `server.port` in
  `application.properties`, or stop the other process.
- **"mvn: command not found"** — install Maven, or just use VS Code's Run
  button which uses the bundled Maven from the Java extension.
- **Login works but the board never loads tasks** — check the browser
  console; make sure you're visiting `http://localhost:8080` directly
  (not opening `index.html` as a local file), since the frontend calls
  relative API paths that need to be served by the Spring Boot app.
- **WebSocket shows "Reconnecting…" forever** — usually a corporate
  proxy/firewall blocking WebSocket upgrades; the app still works over
  plain HTTP refresh, you'll just lose live sync.

---

Built as a learning project covering full-stack structure, REST API design,
authentication, and real-time data handling end to end.
