require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const Setting = require("./models/Setting");
const Rubric = require("./models/Rubric");

const ensureDefaults = async () => {
  const existingSetting = await Setting.findOne({ key: "global" });
  if (!existingSetting) {
    await Setting.create({ key: "global" });
  }

  const rubricCount = await Rubric.countDocuments();
  if (rubricCount === 0) {
    await Rubric.create({
      name: "Standard Internship Evaluation Rubric",
      description: "Default rubric covering technical, communication, and professionalism criteria",
      isDefault: true,
      criteria: [
        { name: "Technical Skills", weight: 30, maxScore: 10 },
        { name: "Problem Solving", weight: 20, maxScore: 10 },
        { name: "Communication", weight: 15, maxScore: 10 },
        { name: "Punctuality & Attendance", weight: 15, maxScore: 10 },
        { name: "Teamwork & Initiative", weight: 20, maxScore: 10 },
      ],
    });
  }
};

const startServer = async () => {
  await connectDB();
  await ensureDefaults();

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on 0.0.0.0:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
