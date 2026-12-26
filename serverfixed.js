
const express = require("express");
const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "10kb" }));
app.use(express.text({ type: "text/*", limit: "10kb" }));

const DEFAULT_SID = process.env.SID || "buildlogic";
const channels = new Map();

function getSid(req) {
  return String(
    req.headers.sid ||
    req.query.sid ||
    req.body?.sid ||
    req.body?.SID ||
    DEFAULT_SID
  ).slice(0, 100);
}

function getValue(req) {
  const body = req.body;
  let value;

  if (body && typeof body === "object") {
    value = body.value ??
      body.signal ??
      body.data ??
      body.message;
  } else if (typeof body === "string" && body.length) {
    value = body;
  }

  value ??= req.query.value ??
    req.query.signal ??
    req.query.data;

  if (value === undefined || value === null) {
    return null;
  }

  return String(value).slice(0, 500);
}

function getChannel(sid) {
  if (!channels.has(sid)) {
    channels.set(sid, "0");
  }
  return channels.get(sid);
}

// Browser message sender
app.get("/", (req, res) => {
  const sid = getSid(req);

  res.type("html").send(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Build Logic Relay</title>
    </head>
    <body>
      <h2>Build Logic HTTP Relay</h2>
      <form action="/send?sid=${encodeURIComponent(sid)}" method="POST">
        <input name="value" placeholder="Enter message" required>
        <button type="submit">Send</button>
      </form>
      <p>Current signal: ${getChannel(sid)}</p>
    </body>
    </html>
  `);
});

// Receive POST signals
function receiveSignal(req, res) {
  const sid = getSid(req);
  const value = getValue(req);

  if (value === null) {
    return res.status(400).type("text")
      .send("Missing value");
  }

  channels.set(sid, value);

  res.status(200).type("text").send("OK:" + value);
}

app.post("/", receiveSignal);
app.post("/send", receiveSignal);

// Optional GET signal sender
app.get("/send", (req, res) => {
  const sid = getSid(req);
  const value = getValue(req);

  if (value === null) {
    return res.status(400).send("Missing value");
  }

  channels.set(sid, value);
  res.send("OK:" + value);
});

// Build Logic GET transmitter
app.get("/Return_Date", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.status(200).type("text/plain")
    .send(getChannel(getSid(req)));
});

// JSON testing endpoint
app.get("/data", (req, res) => {
  const sid = getSid(req);
  res.set("Cache-Control", "no-store");
  res.json({
    sid: sid,
    value: getChannel(sid)
  });
});

// Server health check
app.get("/health", (req, res) => {
  res.send("Relay online");
});
// Binary encoder for Build Logic
app.get("/binary", (req, res) => {
  const sid = getSid(req);
  const message = getChannel(sid);

  const binary = Array.from(message)
    .map(char => char.charCodeAt(0).toString(2).padStart(8, "0"))
    .join("");

  res.set("Cache-Control", "no-store");
  res.json({
    sid: sid,
    value: binary
  });
});

const port = process.env.PORT || 3000;

app.listen(port, "0.0.0.0", () => {
  console.log("Build Logic relay running on " + port);
});
