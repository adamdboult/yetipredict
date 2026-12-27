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
  byId("mean").hidden = !state.showRel;
  if (byId("others")) byId("others").hidden = !state.showRel;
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
state.addColour = function () {
  var i, j;
  var colMin = 50;
  var colMax = 200;
  state.d3colours = [];
  for (i = 0; i < 10; i++) {
    var colArr = [];
    for (j = 0; j < 3; j++) {
      colArr.push(colMin + Math.random() * (colMax - colMin));
    }
    state.d3colours.push(d3.rgb(colArr[0], colArr[1], colArr[2]));
  }
};

state.drawGraph = function () {
  state.headLineShowing = "N/A";

  var headLineLocation = state.answers.indexOf(state.selectedAnswer);
  if (state.headline[headLineLocation] > -1) {
    state.headLineShowing =
      state.headline[headLineLocation].toFixed(4) * 100 + "%";
  }

  state.addColour();

  var w = Math.min.apply(null, [
    700,
    document.getElementById("main").clientWidth,
  ]);
  var h = w * (5 / 8);
  var objID;
  const margin = { top: 50, right: 150, bottom: 50, left: 50 };
  var svg;

  var name;
  var allX = [];
  var allY = [];
  var allForMean = [];

  var entry;
  var predictionData = Object.create(null);
  var toAdd;
  var toAddName;
  var useAnswer = state.selectedAnswer;
  var useData = state.localData;
  var xCandidate;
  var yCandidate;
  var nameCandidate;

  state.showGraph = 0;
  for (entry in useData) {
    xCandidate = new Date(useData[entry].date);
    yCandidate = useData[entry].val;
    nameCandidate = useData[entry].name;
    if (useData[entry].answer === useAnswer) {
      state.showGraph = 1;
      toAdd = [yCandidate, xCandidate];
      toAddName = [yCandidate, xCandidate, nameCandidate];
      if (predictionData[useData[entry].name]) {
        predictionData[useData[entry].name].push(toAdd);
      } else {
        predictionData[useData[entry].name] = [toAdd];
      }
      allX.push(xCandidate);
      allY.push(yCandidate);
      allForMean.push(toAddName);
    }
  }

  if (!state.showGraph) {
    byId("d3Master").replaceChildren();
    state.showRel = 0;
    return;
  }
  function Comparator(a, b) {
    if (a[1] < b[1]) return -1;
    if (a[1] > b[1]) return 1;
    return 0;
  }

  allForMean = allForMean.sort(Comparator);

  for (entry in predictionData) {
    predictionData[entry].sort(Comparator);
  }
  var meanInputObject = Object.create(null);
  var meanData = [];
  for (entry in allForMean) {
    meanInputObject[allForMean[entry][2]] = allForMean[entry];
    var useDate = new Date(allForMean[entry][1]);
    var meanTotal = 0;
    var meanCount = 0;
    for (var useName in meanInputObject) {
      meanCount++;
      meanTotal += meanInputObject[useName][0];
    }
    var mean = meanTotal / meanCount;
    meanData.push([mean, useDate]);
  }
  console.log("mean data is; " + meanData);
  var lowestDate = new Date(Math.min.apply(null, allX));
  var highestDate = new Date(Math.max.apply(null, allX));
  var dateMin = new Date(
    lowestDate.getFullYear(),
    lowestDate.getMonth(),
    lowestDate.getDate(),
  );
  var dateMax = new Date(
    highestDate.getFullYear(),
    highestDate.getMonth(),
    highestDate.getDate() + 2,
  );
  var xDomain = [dateMin, dateMax];
  var yDomain = [0, 1];

  var xScale = d3
    .scaleTime()
    .domain(xDomain)
    .range([margin.left, w - margin.right]);
  var yScale = d3
    .scaleLinear()
    .domain(yDomain)
    .range([h - margin.bottom, margin.top]);

  var xAxis = d3
    .axisBottom(xScale)

    .ticks(5);

  var yAxis = d3
    .axisLeft(yScale)

    .ticks(5);

  var mousexVal = function (d) {
    return xScale(new Date(d[1]));
  };
  var mouseyVal = function (d) {
    return yScale(d[0]);
  };

  var line = d3
    .line()
    .x(function (d) {
      return xScale(new Date(d[1]));
    })
    .y(function (d) {
      return yScale(d[0]);
    });

  var axisStyle = {
    fill: "none",
    stroke: "black",
    "stroke-width": "1",
    "shape-rendering": "crispEdges",
    font: "12px sans-serif",
  };
  objID = "d3Master";

  document.getElementById(objID).innerHTML = "";

  svg = d3
    .select("#" + objID)
    .append("svg")
    .attr("width", w)
    .attr("height", h);
  svg.append("rect").attr("width", w).attr("height", h).attr("fill", "white");

  function make_x_axis() {
    return d3
      .axisBottom(xScale)

      .ticks(5);
  }

  function make_y_axis() {
    return d3
      .axisLeft(yScale)

      .ticks(5);
  }

  var gridPathStyle = { "stroke-width": "0", fill: "none", opacity: "1" };

  var gridTickStyle = { stroke: "lightgrey", opacity: "1" };

  var xGridAppend = svg
    .append("g")
    .attr("class", "grid")
    .attr("transform", "translate(0," + (h - margin.bottom) + ")")

    .call(
      make_x_axis()
        .tickSize(-h + (margin.bottom + margin.top))
        .tickFormat(""),
    );

  xGridAppend.selectAll(".grid path").call(applyStyles, gridPathStyle);
  xGridAppend.selectAll(".grid .tick").attr("stroke", "0").attr("opacity", "1");

  var yGridAppend = svg
    .append("g")
    .attr("class", "grid")
    .attr("transform", "translate(" + margin.left + ",0)")
    .call(
      make_y_axis()
        .tickSize(-w + (margin.left + margin.right))
        .tickFormat(""),
    );

  yGridAppend.selectAll(".grid path").call(applyStyles, gridPathStyle);
  yGridAppend.selectAll(".grid .tick").call(applyStyles, gridTickStyle);

  var xAxisAppend = svg
    .append("g")
    .attr("class", "x axis")
    .attr("transform", "translate(" + 0 + "," + (h - margin.bottom) + ")")
    .call(xAxis);
  var yAxisAppend = svg
    .append("g")
    .attr("class", "y axis")
    .attr("transform", "translate(" + margin.left + ",0)")
    .call(yAxis);
  xAxisAppend.selectAll(".axis line, .axis path").call(applyStyles, axisStyle);
  yAxisAppend.selectAll(".axis line, .axis path").call(applyStyles, axisStyle);
  var nameCount = 0;
  var dataSortCallback = function (a, b) {
    return new Date(a[1]) - new Date(b[1]);
  };
  var labelStyle = { font: "12px sans-serif" };
  svg
    .append("svg:text")
    .attr("class", "x label")
    .attr("x", w / 2)
    .attr("y", h - margin.bottom + margin.top - 10)
    .text("Date")
    .attr("text-anchor", "middle")
    .call(applyStyles, labelStyle);

  svg
    .append("text")
    .attr("class", "y label")
    .attr("text-anchor", "middle")
    .attr("x", -(h - margin.bottom + margin.top) / 2)
    .attr("dy", 10)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .text("Probability")
    .call(applyStyles, labelStyle);

  var data, loopLength, j, toPush;

  var textX;
  var textY;
  var iVoted = 0;
  var acceptVoter;

  for (name in predictionData) {
    if (userName) {
      if (userName === name) {
        iVoted = 1;
      }
    }
    acceptVoter = false;

    if (state.toggleOthersBin === 1) {
      acceptVoter = true;
    } else if (userName) {
      if (name === userName) {
        acceptVoter = true;
      }
    } else if (Object.keys(predictionData).length === 1) {
      acceptVoter = true;
    }

    if (acceptVoter) {
      data = JSON.parse(JSON.stringify(predictionData[name]));
      data.sort(dataSortCallback);
      loopLength = data.length;
      data.push([data[data.length - 1][0], dateMax]);
      for (j = 0; j < loopLength; j++) {
        if (j > 0) {
          toPush = [
            data[j - 1][0],
            new Date(new Date(data[j][1]).getTime() - 1),
          ];
          data.push(toPush);
        }
      }
      data.sort(dataSortCallback);

      svg
        .append("path")
        .datum(data)
        .attr("class", "line")
        .attr("d", line)
        .attr("fill", "none")
        .attr("stroke", state.d3colours[nameCount])
        .attr("stroke-width", 1.5); //;

      textX = new Date(data[data.length - 1][1]);
      textY = data[data.length - 1][0];
      svg
        .append("text")
        .attr("class", "x label")
        .attr("x", xScale(textX))
        .attr("y", yScale(textY))
        .attr("font", "12px sans-serif")
        .text(name);

      svg
        .selectAll("circle" + name)
        .data(data)
        .enter()
        .append("circle")
        .attr("cx", mousexVal)
        .attr("cy", mouseyVal)
        .attr("r", 1);
    }
    nameCount = nameCount + 1;
  }

  state.showRel = 0;
  state.showMean = 1;

  var requiredUsers;
  requiredUsers = iVoted;

  if (nameCount > requiredUsers) {
    state.showRel = 1;
    if (state.toggleMeanBin === 0) {
      state.showMean = 0;
    } else if (Object.keys(predictionData).length === 1) {
      state.showMean = 0;
    }
  } else {
    state.showMean = 0;
  }
  if (state.showMean === 1) {
    data = JSON.parse(JSON.stringify(meanData));
    data.sort(dataSortCallback);
    loopLength = data.length;
    data.push([data[data.length - 1][0], dateMax]);
    for (j = 0; j < loopLength; j++) {
      if (j > 0) {
        toPush = [data[j - 1][0], new Date(new Date(data[j][1]).getTime() - 1)];
        data.push(toPush);
      }
    }
    data.sort(dataSortCallback);

    svg
      .append("path")
      .datum(data)
      .attr("class", "line")
      .attr("d", line)
      .attr("fill", "none")
      .attr("stroke", "black")
      .attr("stroke-width", "3");

    textX = new Date(data[data.length - 1][1]);
    textY = data[data.length - 1][0];
    svg
      .selectAll("circle" + name)
      .data(data)
      .enter()
      .append("circle")
      .attr("cx", mousexVal)
      .attr("cy", mouseyVal)
      .attr("r", 1);
  }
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
  const svg = document.querySelector("#d3Master svg");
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

function applyStyles(selection, styles) {
  for (const [name, value] of Object.entries(styles))
    selection.style(name, value);
}
