require("dotenv").config();

const express = require("express");
const session = require("express-session");
const expressLayouts = require("express-ejs-layouts");
const path = require("path");

const app = express();

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.set("layout", "layout");

// Middleware
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 },
  })
);

// Pass user to all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// Pass current path to all views (for active nav highlighting)
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

// Auth middleware
const { requireAuth, requireAdmin } = require("./middleware/auth");

// Routes
const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const commandesRoutes = require("./routes/commandes");
const feuillesRoutes = require("./routes/feuilles");
const articlesRoutes = require("./routes/articles");
const designsRoutes = require("./routes/designs");
const tissusRoutes = require("./routes/tissus");
const patronageRoutes = require("./routes/patronage");
const apiArticlesRoutes = require("./routes/api/articles");
const apiDesignsRoutes = require("./routes/api/designs");
const apiTissusRoutes = require("./routes/api/tissus");
const apiPatronageRoutes = require("./routes/api/patronage");
const adminRoutes = require("./routes/admin");
const apiOdooRoutes = require("./routes/api/odoo");
const apiFeuillesRoutes = require("./routes/api/feuilles");

app.use("/", authRoutes);
app.use("/dashboard", requireAuth, dashboardRoutes);
app.use("/commandes", requireAuth, commandesRoutes);
app.use("/feuilles", requireAuth, feuillesRoutes);
app.use("/articles", requireAuth, articlesRoutes);
app.use("/designs", requireAuth, designsRoutes);
app.use("/tissus", requireAuth, tissusRoutes);
app.use("/patronage", requireAuth, patronageRoutes);
app.use("/api/articles", requireAuth, apiArticlesRoutes);
app.use("/api/designs", requireAuth, apiDesignsRoutes);
app.use("/api/tissus", requireAuth, apiTissusRoutes);
app.use("/api/patronage", requireAuth, apiPatronageRoutes);
app.use("/admin", requireAdmin, adminRoutes);
app.use("/api/odoo", requireAuth, apiOdooRoutes);
app.use("/api/feuilles", requireAuth, apiFeuillesRoutes);

// Redirect root to dashboard
app.get("/", (req, res) => {
  res.redirect("/dashboard");
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log("Server running on http://localhost:" + port);
});
