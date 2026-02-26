const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const Record = require("./models/Record");
const multer = require("multer");
const Tesseract = require("tesseract.js");
const fs = require("fs");
require("dotenv").config();

const app = express();

/* ===============================
   MIDDLEWARE
================================ */

// Temporary open CORS (we will restrict after frontend deploy)
app.use(cors({ origin: "*" }));

app.use(express.json());

/* ===============================
   HEALTH CHECK ROUTE
================================ */
app.get("/", (req, res) => {
  res.send("Backend is running successfully 🚀");
});

/* ===============================
   MONGODB CONNECTION
================================ */
mongoose.set("strictQuery", true);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log("Mongo Error:", err));

/* ===============================
   ENSURE UPLOAD FOLDER EXISTS
================================ */
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

/* ===============================
   MULTER CONFIG
================================ */
const upload = multer({
  dest: "uploads/",
});

/* ===============================
   GET ALL RECORDS
================================ */
app.get("/records", async (req, res) => {
  try {
    const records = await Record.find().sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch records" });
  }
});

/* ===============================
   CREATE NEW RECORD
================================ */
app.post("/records", async (req, res) => {
  try {
    const newRecord = new Record(req.body);
    await newRecord.save();
    res.status(201).json(newRecord);
  } catch (error) {
    res.status(500).json({ error: "Failed to save record" });
  }
});

/* ===============================
   UPDATE RECORD
================================ */
app.put("/records/:id", async (req, res) => {
  try {
    const updatedRecord = await Record.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    if (!updatedRecord) {
      return res.status(404).json({ error: "Record not found" });
    }

    res.json(updatedRecord);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Update failed" });
  }
});

/* ===============================
   DELETE RECORD
================================ */
app.delete("/records/:id", async (req, res) => {
  try {
    const deleted = await Record.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: "Record not found" });
    }

    res.json({ message: "Record deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Delete failed" });
  }
});

/* ===============================
   OCR TEXT PARSER
================================ */
function parseFields(text) {
  const normalized = text.replace(/\r/g, "");

  const extract = (patterns) => {
    for (let pattern of patterns) {
      const match = normalized.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }
    return "";
  };

  const clean = (value) =>
    value
      .replace(/^[^a-zA-Z0-9]+/, "")
      .replace(/[^a-zA-Z0-9:/\s-]+$/g, "")
      .trim();

  return {
    name: clean(extract([
      /name\s*:?[\s]*([^\n]+)/i,
      /nane\s*:?[\s]*([^\n]+)/i,
    ])),
    dob: clean(extract([
      /dob\s*:?[\s]*([^\n]+)/i,
      /d0b\s*:?[\s]*([^\n]+)/i,
    ])),
    place: clean(extract([
      /place\s*:?[\s]*([^\n]+)/i,
      /ploce\s*:?[\s]*([^\n]+)/i,
    ])),
    time: clean(extract([
      /time\s*:?[\s]*([^\n]+)/i,
    ])),
    hospital: clean(extract([
      /hospital\s*:?[\s]*([^\n]+)/i,
    ])),
    father: clean(extract([
      /father\s*:?[\s]*([^\n]+)/i,
    ])),
    mother: clean(extract([
      /mother\s*:?[\s]*([^\n]+)/i,
    ])),
  };
}

/* ===============================
   OCR UPLOAD
================================ */
app.post("/upload", upload.single("image"), async (req, res) => {
  try {
    const result = await Tesseract.recognize(
      req.file.path,
      "eng"
    );

    const text = result.data.text;
    const structuredData = parseFields(text);

    res.json({
      message: "OCR processed successfully",
      structured: structuredData,
      rawText: text,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "OCR failed" });
  }
});

/* ===============================
   SERVER START
================================ */
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});