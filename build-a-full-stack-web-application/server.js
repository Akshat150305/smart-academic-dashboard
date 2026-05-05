const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

mongoose
  .connect("mongodb://127.0.0.1:27017/smartAcademicDashboard")
  .then(function () {
    console.log("MongoDB connected successfully");
  })
  .catch(function (error) {
    console.log("MongoDB connection error:", error.message);
  });

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    course: {
      type: String,
      required: true,
      trim: true,
    },
    semester: {
      type: String,
      default: "Not set",
      trim: true,
    },
  },
  { timestamps: true }
);

const attendanceSchema = new mongoose.Schema(
  {
    subjectName: {
      type: String,
      required: true,
      trim: true,
    },
    attended: {
      type: Number,
      required: true,
      min: 0,
    },
    total: {
      type: Number,
      required: true,
      min: 1,
    },
    percentage: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const marksSchema = new mongoose.Schema(
  {
    subjectName: {
      type: String,
      required: true,
      trim: true,
    },
    marks: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    grade: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const topicSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Subject = mongoose.model("Subject", subjectSchema);
const Student = mongoose.model("Student", studentSchema);
const Attendance = mongoose.model("Attendance", attendanceSchema);
const Marks = mongoose.model("Marks", marksSchema);
const Topic = mongoose.model("Topic", topicSchema);

function getGrade(marks) {
  if (marks >= 80) return "A";
  if (marks >= 60) return "B";
  if (marks >= 40) return "C";
  return "Fail";
}

app.get("/", function (req, res) {
  res.sendFile(path.join(__dirname, "frontend.html"));
});

app.post("/addSubject", async function (req, res) {
  try {
    const name = String(req.body.name || "").trim();

    if (!name) {
      return res.status(400).json({ message: "Subject name is required" });
    }

    const subject = new Subject({ name: name });
    await subject.save();
    res.status(201).json({ message: "Subject added successfully", subject: subject });
  } catch (error) {
    res.status(500).json({ message: "Error adding subject", error: error.message });
  }
});

app.get("/subjects", async function (req, res) {
  try {
    const subjects = await Subject.find().sort({ createdAt: -1 });
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ message: "Error getting subjects", error: error.message });
  }
});

app.post("/students", async function (req, res) {
  try {
    const name = String(req.body.name || "").trim();
    const course = String(req.body.course || "").trim();
    const semester = String(req.body.semester || "Not set").trim();

    if (!name || !course) {
      return res.status(400).json({ message: "Student name and course are required" });
    }

    const student = new Student({
      name: name,
      course: course,
      semester: semester || "Not set",
    });

    await student.save();
    res.status(201).json({ message: "Student added successfully", student: student });
  } catch (error) {
    res.status(500).json({ message: "Error adding student", error: error.message });
  }
});

app.get("/students", async function (req, res) {
  try {
    const students = await Student.find().sort({ createdAt: -1 });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: "Error getting students", error: error.message });
  }
});

app.get("/stats", async function (req, res) {
  try {
    const totalStudents = await Student.countDocuments();
    const totalSubjects = await Subject.countDocuments();
    const attendance = await Attendance.find();
    const marks = await Marks.find();
    const topics = await Topic.find();

    let averageAttendance = 0;
    let averageMarks = 0;
    let topicCompletion = 0;
    let completedTopics = 0;

    for (let i = 0; i < attendance.length; i++) {
      averageAttendance += attendance[i].percentage;
    }

    for (let i = 0; i < marks.length; i++) {
      averageMarks += marks[i].marks;
    }

    for (let i = 0; i < topics.length; i++) {
      if (topics[i].completed) {
        completedTopics++;
      }
    }

    if (attendance.length > 0) {
      averageAttendance = averageAttendance / attendance.length;
    }

    if (marks.length > 0) {
      averageMarks = averageMarks / marks.length;
    }

    if (topics.length > 0) {
      topicCompletion = (completedTopics / topics.length) * 100;
    }

    res.json({
      totalStudents: totalStudents,
      totalSubjects: totalSubjects,
      averageAttendance: averageAttendance,
      averageMarks: averageMarks,
      topicCompletion: topicCompletion,
    });
  } catch (error) {
    res.status(500).json({ message: "Error getting stats", error: error.message });
  }
});

app.delete("/deleteSubject/:id", async function (req, res) {
  try {
    const deletedSubject = await Subject.findByIdAndDelete(req.params.id);

    if (!deletedSubject) {
      return res.status(404).json({ message: "Subject not found" });
    }

    res.json({ message: "Subject deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting subject", error: error.message });
  }
});

app.post("/addAttendance", async function (req, res) {
  try {
    const subjectName = String(req.body.subjectName || "").trim();
    const attended = Number(req.body.attended);
    const total = Number(req.body.total);

    if (!subjectName || !Number.isFinite(attended) || !Number.isFinite(total)) {
      return res.status(400).json({ message: "Please enter valid attendance details" });
    }

    if (attended < 0 || total <= 0 || attended > total) {
      return res.status(400).json({ message: "Attended lectures must be between 0 and total lectures" });
    }

    const percentage = (attended / total) * 100;
    const status = percentage >= 75 ? "Good" : "Low Attendance";

    const attendance = new Attendance({
      subjectName: subjectName,
      attended: attended,
      total: total,
      percentage: percentage,
      status: status,
    });

    await attendance.save();
    res.status(201).json({ message: "Attendance added successfully", attendance: attendance });
  } catch (error) {
    res.status(500).json({ message: "Error adding attendance", error: error.message });
  }
});

app.get("/attendance", async function (req, res) {
  try {
    const attendance = await Attendance.find().sort({ createdAt: -1 });
    res.json(attendance);
  } catch (error) {
    res.status(500).json({ message: "Error getting attendance", error: error.message });
  }
});

app.post("/addMarks", async function (req, res) {
  try {
    const subjectName = String(req.body.subjectName || "").trim();
    const marksValue = Number(req.body.marks);

    if (!subjectName || !Number.isFinite(marksValue)) {
      return res.status(400).json({ message: "Please enter valid marks details" });
    }

    if (marksValue < 0 || marksValue > 100) {
      return res.status(400).json({ message: "Marks must be between 0 and 100" });
    }

    const grade = getGrade(marksValue);
    const marks = new Marks({
      subjectName: subjectName,
      marks: marksValue,
      grade: grade,
    });

    await marks.save();
    res.status(201).json({ message: "Marks added successfully", marks: marks });
  } catch (error) {
    res.status(500).json({ message: "Error adding marks", error: error.message });
  }
});

app.get("/marks", async function (req, res) {
  try {
    const marks = await Marks.find().sort({ createdAt: -1 });
    res.json(marks);
  } catch (error) {
    res.status(500).json({ message: "Error getting marks", error: error.message });
  }
});

app.post("/addTopic", async function (req, res) {
  try {
    const title = String(req.body.title || "").trim();

    if (!title) {
      return res.status(400).json({ message: "Topic title is required" });
    }

    const topic = new Topic({ title: title });
    await topic.save();
    res.status(201).json({ message: "Topic added successfully", topic: topic });
  } catch (error) {
    res.status(500).json({ message: "Error adding topic", error: error.message });
  }
});

app.get("/topics", async function (req, res) {
  try {
    const topics = await Topic.find().sort({ createdAt: -1 });
    res.json(topics);
  } catch (error) {
    res.status(500).json({ message: "Error getting topics", error: error.message });
  }
});

app.put("/completeTopic/:id", async function (req, res) {
  try {
    const topic = await Topic.findById(req.params.id);

    if (!topic) {
      return res.status(404).json({ message: "Topic not found" });
    }

    topic.completed = true;
    await topic.save();
    res.json({ message: "Topic marked as completed", topic: topic });
  } catch (error) {
    res.status(500).json({ message: "Error updating topic", error: error.message });
  }
});

app.delete("/deleteTopic/:id", async function (req, res) {
  try {
    const deletedTopic = await Topic.findByIdAndDelete(req.params.id);

    if (!deletedTopic) {
      return res.status(404).json({ message: "Topic not found" });
    }

    res.json({ message: "Topic deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting topic", error: error.message });
  }
});

const server = app.listen(PORT, function () {
  console.log("Smart Academic Dashboard server running on http://localhost:" + PORT);
});

server.on("error", function (error) {
  if (error.code === "EADDRINUSE") {
    console.log("Port " + PORT + " is already in use.");
    console.log("Open http://localhost:" + PORT + " if the dashboard is already running.");
    console.log("Or start another copy with a different port, for example: $env:PORT=3001; npm start");
  } else {
    console.log("Server error:", error.message);
  }
});
