import { request, onSubmit } from "./api.js";
onSubmit("create", async ({ group, open, verbose }) => {
  const result = await request("/newgroupsend", {
    group: group.trim(),
    open: Number(open),
    verbose: verbose.trim() || null,
  });
  if (!result.success) throw new Error("Could not create group.");
  location.replace("/group/" + result.groupLower);
});
