import { request, onSubmit, report } from "./api.js";
const { group } = document.getElementById("group").dataset;
async function changeMember(route, user) {
  const result = await request(route, { group, user });
  if (!result.success) throw new Error("Could not change membership.");
  location.reload();
}
onSubmit("addMember", ({ user }) =>
  changeMember("/updateMembers", user.trim()),
);
for (const button of document.querySelectorAll("[data-member]")) {
  button.onclick = () => {
    if (confirm("Remove this member?"))
      changeMember("/removeMember", button.dataset.member).catch(report);
  };
}
document.getElementById("deleteGroup")?.addEventListener("click", () => {
  if (confirm("Delete this group?"))
    request("/deleteGroup", { group })
      .then(() => location.assign("/predict"))
      .catch(report);
});
