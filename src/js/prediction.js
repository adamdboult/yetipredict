import { add, chart, colour, grid, legend, scale } from "./svg.js";
import { request, report, onSubmit, userLink } from "./api.js";
const byId = (id) => document.getElementById(id);
const { group, prediction, user: userName } = byId("prediction").dataset;
const key = { group, prediction };
const state = {
  toggleMeanBin: 1,
  toggleOthersBin: 0,
};

function comments(items) {
  const list = byId("comments");
  list.replaceChildren();
  for (const item of items) {
    const row = byId("commentRow").content.cloneNode(true);
    row.querySelector(".author").append(userLink(item.name));
    row.querySelector(".date").textContent =
      ": " + new Date(item.date).toDateString();
    row.querySelector(".text").textContent = item.text;
    row.querySelector("button")?.addEventListener("click", () => {
      if (confirm("Delete comment?"))
        changeComment("/deleteComment", { commentID: item._id }).catch(report);
    });
    list.append(row);
  }
}
async function changeComment(route, payload) {
  const result = await request(route, { ...key, ...payload });
  if (route === "/sendComment" && !result.success)
    throw new Error("Could not post comment.");
  comments(await request("/commentData", key));
}
onSubmit("comment", async ({ comment }) => {
  await changeComment("/sendComment", { comment: comment.trim() });
  byId("comment").reset();
});
onSubmit("forecast", async ({ value }) => {
  await request("/sub", {
    ...key,
    val: Number(value),
    answer: state.selectedAnswer,
  });
  await load();
});
async function load() {
  const data = await request("/predictData", key);
  if (!data.answers?.length) throw new Error("Prediction unavailable.");
  state.answers = data.answers;
  state.headline = data.headline;
  state.localData = data.data;
  state.outcomes = new Map(
    data.outcomes.map((item) => [item.answer, item.outcome]),
  );
  byId("description").textContent = data.verbose;
  byId("updates").replaceChildren(
    ...(data.verboseUpdate || []).map((item) => {
      const p = document.createElement("p");
      p.textContent =
        "Update: " +
        item.text +
        (item.date ? " (" + new Date(item.date).toDateString() + ")" : "");
      return p;
    }),
  );
  comments(data.comment || []);
  byId("answer").replaceChildren(
    ...state.answers.map((answer) => new Option(answer, answer)),
  );
  if (state.answers.includes(state.selectedAnswer))
    byId("answer").value = state.selectedAnswer;
  byId("csv").disabled = false;
  render();
}
function render() {
  if (!state.answers) return;
  state.selectedAnswer = byId("answer").value;
  const outcome = state.outcomes.get(state.selectedAnswer);
  const closed = outcome === 0 || outcome === 1;
  if (byId("forecast")) byId("forecast").hidden = closed;
  state.drawGraph();
  byId("headline").textContent = closed
    ? "Closed: " +
      state.selectedAnswer +
      " is " +
      (outcome ? "True!" : "False!")
    : "Chance of " +
      state.selectedAnswer +
      " being correct: " +
      state.headLineShowing;
  byId("empty").hidden = !!state.showGraph;
  byId("png").disabled = !state.showGraph;
  byId("mean").hidden = !state.multipleUsers;
  if (byId("others")) byId("others").hidden = !state.multipleUsers;
}
byId("answer").onchange = render;
byId("mean").onclick = () => {
  state.toggleMeanBin = 1 - state.toggleMeanBin;
  render();
};
byId("others")?.addEventListener("click", () => {
  state.toggleOthersBin = 1 - state.toggleOthersBin;
  render();
});
byId("csv").onclick = () => state.JSONToCSVConvertor();
byId("png").onclick = downloadGraph;
window.addEventListener("resize", render);
state.drawGraph = function () {
  const answer = state.selectedAnswer;
  const headline = state.headline[state.answers.indexOf(answer)];
  state.headLineShowing =
    headline >= 0 ? Number((headline * 100).toFixed(2)) + "%" : "N/A";
  const container = byId("forecastChart");
  const events = state.localData
    .filter((item) => item.answer === answer)
    .map((item) => ({
      name: item.name,
      time: new Date(item.date).getTime(),
      value: Number(item.val),
    }))
    .filter((item) => Number.isFinite(item.time) && Number.isFinite(item.value))
    .sort((a, b) => a.time - b.time);
  state.showGraph = events.length > 0;

  state.multipleUsers = false;
  container.replaceChildren();
  if (!events.length) return;

  // Each user contributes their most recent probability once to the mean.
  const histories = new Map();
  const mean = [];
  let total = 0;
  for (const point of events) {
    if (!histories.has(point.name)) histories.set(point.name, []);
    const history = histories.get(point.name);
    total += point.value - (history.at(-1)?.value ?? 0);
    history.push(point);
    mean.push({ time: point.time, value: total / histories.size });
  }
  state.multipleUsers = histories.size > 1;

  const lines = [];
  let index = 0;
  for (const [name, points] of histories) {
    const stroke = colour(index++);
    if (state.toggleOthersBin || name === userName || histories.size === 1) {
      lines.push({ name, points, stroke });
    }
  }
  if (histories.size > 1 && state.toggleMeanBin)
    lines.push({ name: "Mean", points: mean, stroke: "#192b41", mean: true });

  const start = new Date(events[0].time);
  start.setHours(0, 0, 0, 0);
  const end = new Date(events.at(-1).time);
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 2);
  const width = Math.min(760, Math.max(300, container.clientWidth));
  const left = 58,
    right = width - 42,
    top = 20,
    bottom = Math.max(205, Math.round(width * 0.48));
  const svg = chart(
    container,
    width,
    bottom + 68 + 20 * lines.length,
    "Probability over time for " + answer,
  );
  const x = scale(+start, +end, left, right);
  const y = scale(0, 1, bottom, top);
  const days = Math.round((end - start) / 86400000);
  const count = Math.min(days, Math.floor((right - left) / 85));
  const dates = [];
  for (let i = 0; i <= count; i++) {
    const day = new Date(start);
    day.setDate(day.getDate() + Math.round((days * i) / count));
    dates.push([
      x(+day),
      day.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "2-digit",
      }),
    ]);
  }
  grid(
    svg,
    left,
    top,
    right,
    bottom,
    dates,
    Array.from({ length: 6 }, (_, i) => [y(i / 5), i / 5]),
  );
  add(
    svg,
    "text",
    { x: (left + right) / 2, y: bottom + 40, "text-anchor": "middle" },
    "Date",
  );
  add(
    svg,
    "text",
    {
      x: -(top + bottom) / 2,
      y: 16,
      "text-anchor": "middle",
      transform: "rotate(-90)",
    },
    "Probability",
  );
  for (const line of lines) {
    const { points, stroke } = line;
    let d = "M" + x(points[0].time) + " " + y(points[0].value);
    for (const point of points.slice(1))
      d += "H" + x(point.time) + "V" + y(point.value);
    add(svg, "path", {
      class: "line",
      d: d + "H" + right,
      fill: "none",
      stroke,
      "stroke-width": line.mean ? 3 : 1.5,
    });
    for (const point of points) {
      const dot = add(svg, "circle", {
        cx: x(point.time),
        cy: y(point.value),
        r: 2.5,
        fill: stroke,
      });
      add(
        dot,
        "title",
        {},
        line.name +
          " · " +
          new Date(point.time).toLocaleString("en-GB") +
          " · " +
          Number((point.value * 100).toFixed(2)) +
          "%",
      );
    }
  }
  legend(svg, lines, bottom + 60);
};

state.JSONToCSVConvertor = function () {
  var arrData = state.localData;
  var i;
  var CSV = "";
  var row = "";

  console.log("downloading this data; " + JSON.stringify(arrData));

  row = '"Name","Answer","Date","Value"';
  for (i = 0; i < arrData.length; i++) {
    if (arrData[i].name) {
      CSV += row + "\r\n";
      row = "";
      row += '"' + arrData[i].name + '",';
      row += '"' + arrData[i].answer + '",';
      row += '"' + arrData[i].date + '",';
      row += '"' + arrData[i].val + '"';
    }
  }
  CSV += row + "\r\n";

  var fileName = "";
  var ReportTitle = "EconYeti data";
  fileName += ReportTitle.replace(/ /g, "_");

  var uri = "data:text/csv;charset=utf-8," + encodeURIComponent(CSV);

  var link = document.createElement("a");
  link.href = uri;

  link.download = fileName + ".csv";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
function downloadGraph() {
  const svg = document.querySelector("#forecastChart svg");
  if (!svg) return;
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d").drawImage(image, 0, 0);
    const link = document.createElement("a");
    link.download = "sample.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(svg));
}

load().catch(report);
