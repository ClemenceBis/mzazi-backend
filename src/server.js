import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import medecinRoutes from "./routes/medecin.routes.js";
import patienteRoutes from "./routes/patiente.routes.js";
import { rechargerReglesExpert } from "./expert/moteurInference.js";
import { demarrerRappelsRdv } from "./services/rappelsRdv.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/medecin", medecinRoutes);
app.use("/api/patiente", patienteRoutes);

app.get("/", (req, res) => {
  res.json({ message: "API Suivi Grossesse - opérationnelle" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
  await rechargerReglesExpert();
  demarrerRappelsRdv();
});