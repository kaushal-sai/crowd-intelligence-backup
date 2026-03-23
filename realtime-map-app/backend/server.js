const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

io.on("connection", (socket) => {
  console.log("User connected");
});

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

console.log("SUPABASE URL:", process.env.SUPABASE_URL);

app.get("/", (req, res) => {
  res.send("Server running");
});

app.get("/reports", async (req, res) => {
  const { data, error } = await supabase.from("reports").select("*");

  console.log("DATA:", data);
  console.log("ERROR:", error);

  if (error) return res.status(500).json(error);

  res.json(data);
});

app.post("/report", async (req, res) => {
  const { title, type, lat, lng, user } = req.body;

  const { data, error } = await supabase
    .from("reports")
    .insert([{ title, type, lat, lng, user, upvotes: 0 }])
    .select();

  if (error) return res.status(500).json(error);

  io.emit("new-report", data[0]);

  res.json(data[0]);
});

app.post("/vote/:id", async (req, res) => {
  const id = req.params.id;

  console.log("Vote hit:", id);

  const { data: report, error } = await supabase
    .from("reports")
    .select("*")
    .eq("id", id)
    .single();

  if (error) return res.status(500).json(error);

  const { data, error: updateError } = await supabase
    .from("reports")
    .update({ upvotes: report.upvotes + 1 })
    .eq("id", id)
    .select();

  if (updateError) return res.status(500).json(updateError);

  io.emit("vote-update", data[0]);

  res.json(data[0]);
});

app.get("/test-post", async (req, res) => {
  const response = await fetch("http://192.168.29.61:3000/report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title: "Live test",
      type: "crowd",
      lat: 17.385,
      lng: 78.4867
    })
  });

  const data = await response.json();
  res.json(data);
});

server.listen(3000, "0.0.0.0", () => {
  console.log("Server running on port 3000");
});
