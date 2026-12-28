import { request, onSubmit } from "./api.js";
onSubmit("create", async ({ desc, answers, verbose, end, source }) => {
  const result = await request("/newpredictsend", {
    group: document.getElementById("create").dataset.group,
    prediction: desc.trim(),
    answers: answers.trim(),
    verbose: verbose.trim() || null,
    end: end ? new Date(end) : null,
    source: source.trim() || null,
  });
  if (!result.success) throw new Error("Could not create prediction.");
  location.replace(
    "/group/" + result.groupLower + "/" + result.predictionLower,
  );
});
