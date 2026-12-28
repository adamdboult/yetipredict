import { request, report, userLink } from "./api.js";
async function listUsers() {
  const { users } = await request("/getUserList");
  const list = document.getElementById("users");
  for (const user of users) {
    const row = document.createElement("div");
    row.append(userLink(user));
    const template = document.getElementById("deleteUser");
    if (template) {
      const button = template.content.firstElementChild.cloneNode(true);
      button.onclick = () => {
        if (confirm("Delete user " + user + "?"))
          request("/deleteUser", { user })
            .then(() => location.reload())
            .catch(report);
      };
      row.append(button);
    }
    list.append(row);
  }
}
listUsers().catch(report);
