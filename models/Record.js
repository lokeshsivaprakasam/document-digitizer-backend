const mongoose = require("mongoose");

const recordSchema = new mongoose.Schema({
  name: String,
  dob: String,
  place: String,
  time: String,
  hospital: String,
  father: String,
  mother: String,
}, {
  timestamps: true
});

module.exports = mongoose.model("Record", recordSchema);