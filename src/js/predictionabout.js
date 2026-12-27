import { request, onSubmit, report, userLink } from "./api.js";
const { group, prediction } = document.getElementById("settings").dataset;
const key = { group, prediction };
async function load() {
  const data = await request("/predictData", key);
  document.getElementById("author").append(userLink(data.author));
  document.getElementById("end").textContent = data.end
    ? new Date(data.end).toDateString()
    : "";
  document.getElementById("source").textContent = data.source || "";
  for (const user of data.users || []) {
    const row = document.createElement("div");
    row.append(userLink(user));
    document.getElementById("users").append(row);
  }
}
load().catch(report);
for (const button of document.querySelectorAll("[data-outcome]")) {
  button.onclick = () => {
    if (confirm("Set this answer to " + button.textContent + "?")) {
      request("/declareAnswer", {
        ...key,
        answer: button.dataset.answer,
        outcome: Number(button.dataset.outcome),
      })
        .then(() => location.reload())
        .catch(report);
    }
  };
}
onSubmit("update", async ({ comment }) => {
  if (!confirm("Add this update to the description?")) return;
  const result = await request("/sendUpdate", {
    ...key,
    comment: comment.trim(),
  });
  if (!result.success) throw new Error("Could not add update.");
  location.reload();
});
document.getElementById("deletePrediction")?.addEventListener("click", () => {
  if (confirm("Delete this prediction?"))
    request("/deleteGraph", key)
      .then(() => location.assign("/predict"))
      .catch(report);
});
